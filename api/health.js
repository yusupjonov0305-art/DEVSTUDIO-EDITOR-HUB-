'use strict';

module.exports = async function handler(req, res) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const hasGemini = apiKey.length > 10;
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
};
