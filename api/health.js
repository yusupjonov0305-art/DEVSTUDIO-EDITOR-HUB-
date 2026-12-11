module.exports = async function handler(req, res) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const hasGemini = apiKey.length > 10;
  const hasTidb = Boolean(process.env.TIDB_HOST && process.env.TIDB_USER);

  return res.status(200).json({
    ok: true,
    status: "ok",
    ai: hasGemini,
    gemini: hasGemini,
    hasGemini: hasGemini,
    aiConnected: hasGemini,
    db: hasTidb,
    dbConnected: hasTidb,
    model: hasGemini ? "gemini-4-hydrogen" : null
  });
};
