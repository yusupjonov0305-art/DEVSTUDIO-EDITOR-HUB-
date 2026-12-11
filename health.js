export default async function handler(req, res) {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const hasTidb = Boolean(process.env.TIDB_HOST && process.env.TIDB_USER);

  return res.status(200).json({
    ok: true,
    aiConnected: hasGemini,
    dbConnected: hasTidb,
    model: hasGemini ? "gemini-4-hydrogen" : null
  });
}
