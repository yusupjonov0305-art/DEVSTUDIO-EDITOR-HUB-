import { GoogleGenAI } from "@google/genai";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Faqat POST so'rov qabul qilinadi" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Serverda GEMINI_API_KEY sozlanmagan!" });
  }

  try {
    const { prompt, currentSql, errorMsg, mode } = req.body || {};
    const ai = new GoogleGenAI({ apiKey });

    const systemInstruction =
      mode === "fix"
        ? "Sen tajribali MySQL/TiDB mutaxassisisan. Berilgan SQL koddagi xatoni tuzat va faqat toza, ishlaydigan SQL kodning o'zini qaytar. Izoh yoki markdown (```sql) ishlatma."
        : "Sen tajribali MySQL/TiDB mutaxassisisan. Foydalanuvchi talabiga mos toza, xatosiz SQL kod yozib ber. Faqat SQL kodning o'zini qaytar, izoh yoki markdown (```sql) ishlatma.";

    const userMessage =
      mode === "fix"
        ? `Ushbu SQL kodda xatolik chiqdi:\n${currentSql}\n\nXatolik matni:\n${errorMsg}\n\nTo'g'rilangan SQL kodni ber:`
        : `Topshiriq: ${prompt}\n${currentSql ? `Hozirgi kod:\n\${currentSql}` : ""}`;

    // Asosiy va zaxira modellar ketma-ketligi
    const models = ["gemini-3.5-flash-lite", "gemini-4-hydrogen"];
    let lastError = null;

    for (const modelName of models) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: `${systemInstruction}\n\n${userMessage}`,
        });

        const cleanedSql = (response.text || "")
          .replace(/^```sql\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/```$/g, "")
          .trim();

        return res.status(200).json({ sql: cleanedSql, model: modelName });
      } catch (err) {
        lastError = err;
      }
    }

    return res.status(500).json({ error: lastError?.message || "AI model javob bermadi" });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Ichki server xatosi" });
  }
}
