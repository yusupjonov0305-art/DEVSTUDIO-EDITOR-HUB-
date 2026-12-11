'use strict';

const { GoogleGenAI } = require('@google/genai');

const FORBIDDEN_SQL = /\b(DROP\s+DATABASE|CREATE\s+DATABASE|ALTER\s+DATABASE|USE\s+|GRANT\s+|REVOKE\s+|SHUTDOWN)\b/i;

function cleanSQL(text) {
  return String(text || '')
    .replace(/^```(?:sql|mysql)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  const model = String(process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();

  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' || url.searchParams.get('health')) {
    return res.status(200).json({
      status: 'ok',
      ai_ready: Boolean(apiKey),
      ai_model: model
    });
  }

  if (!apiKey) {
    return res.status(503).json({
      status: 'error',
      message: "Serverda GEMINI_API_KEY sozlanmagan. Vercel Environment Variables bo'limiga kalitni qo'shing."
    });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  const prompt = String(body.prompt || '').trim();
  const currentSql = String(body.current_sql || '').trim();
  const errorMsg = String(body.error_msg || '').trim();

  if (!prompt && !errorMsg) {
    return res.status(400).json({ status: 'error', message: "AI uchun topshiriq yozing." });
  }

  const systemInstruction =
    "Sen DevStudio Editor Hub ichidagi tajribali MySQL va TiDB SQL dasturchisisan. " +
    "Foydalanuvchi so'roviga mos, sintaksisi to'g'ri SQL yoz. Javobda FAQAT SQL kod bo'lsin, markdown ishlatma. " +
    "CREATE DATABASE, DROP DATABASE, ALTER DATABASE, USE, GRANT, REVOKE, SHUTDOWN buyruqlarini yozma.";

  const userTask = errorMsg
    ? `Quyidagi SQL koddagi xatoni tuzat. To'liq ishga tayyor SQL qaytar:\n\nHozirgi SQL:\n${currentSql}\n\nXatolik:\n${errorMsg}`
    : `Topshiriq:\n${prompt}\n\nMavjud SQL (kontekst):\n${currentSql || "(bo'sh)"}`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: userTask,
      config: { systemInstruction }
    });

    const sql = cleanSQL(response.text);
    if (!sql) throw new Error("Gemini javobida SQL matni topilmadi.");
    if (FORBIDDEN_SQL.test(sql)) {
      return res.status(400).json({ status: 'error', message: "AI xavfsizlik qoidalariga zid SQL qaytardi." });
    }

    return res.status(200).json({ status: 'success', sql, model });
  } catch (err) {
    return res.status(502).json({ status: 'error', message: err.message || "Gemini API xatosi." });
  }
};
