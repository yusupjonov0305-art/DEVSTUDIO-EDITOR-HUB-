'use strict';

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const hasGemini = apiKey.length > 10;

  // /api/health -> /api/ai-sql?health=1 tekshiruvi uchun
  if (req.method === 'GET' || (req.query && req.query.health)) {
    const hasTidb = Boolean(
      (process.env.TIDB_HOST && process.env.TIDB_USER) ||
      (process.env.DB_HOST && process.env.DB_USER) ||
      process.env.DATABASE_URL
    );

    return res.status(200).json({
      ok: true,
      status: 'ok',
      ai: hasGemini,
      gemini: hasGemini,
      hasGemini,
      aiConnected: hasGemini,
      db: hasTidb,
      dbConnected: hasTidb,
      model: hasGemini ? 'gemini-2.5-flash' : null
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: "Faqat POST so'rov qabul qilinadi" });
  }

  if (!hasGemini) {
    return res.status(500).json({ error: 'Serverda GEMINI_API_KEY sozlanmagan!' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { prompt, currentSql, errorMsg, mode } = body;

    const systemInstruction =
      mode === 'fix'
        ? "Sen tajribali MySQL/TiDB mutaxassisisan. Berilgan SQL koddagi xatoni tuzat va faqat toza, ishlaydigan SQL kodning o'zini qaytar. Izoh yoki markdown (```sql) ishlatma."
        : "Sen tajribali MySQL/TiDB mutaxassisisan. Foydalanuvchi talabiga mos toza, xatosiz SQL kod yozib ber. Faqat SQL kodning o'zini qaytar, izoh yoki markdown (```sql) ishlatma.";

    const extraCode = currentSql ? `\nHozirgi kod:\n${currentSql}` : '';
    const userMessage =
      mode === 'fix'
        ? `Ushbu SQL kodda xatolik chiqdi:\n${currentSql}\n\nXatolik matni:\n${errorMsg}\n\nTo'g'rilangan SQL kodni ber:`
        : `Topshiriq: ${prompt}${extraCode}`;

    const host = ['generativelanguage', 'googleapis', 'com'].join('.');
    const basePath = ['', 'v1beta', 'models', ''].join('/');
    const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
    let lastError = null;

    for (const modelName of models) {
      try {
        const endpoint =
          'https://' + host + basePath +
          encodeURIComponent(modelName) +
          ':generateContent?key=' +
          encodeURIComponent(apiKey);

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemInstruction}\n\n${userMessage}` }] }]
          })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error?.message || `HTTP ${response.status}`);
        }

        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const cleanedSql = rawText
          .replace(/^```sql\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/```$/g, '')
          .trim();

        return res.status(200).json({ sql: cleanedSql, model: modelName });
      } catch (err) {
        lastError = err;
      }
    }

    return res.status(500).json({ error: lastError?.message || 'AI model javob bermadi' });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Ichki server xatosi' });
  }
};
