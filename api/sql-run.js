'use strict';

const { getPool, ensureTables } = require('./_db');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'POST') {
    return res.status(405).json({ status: 'error', error: "Faqat POST so'rov qabul qilinadi" });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const rawSql = String(body.query || body.sql || '').trim();

    if (!rawSql) {
      return res.status(400).json({ status: 'error', error: "SQL so'rov bo'sh!" });
    }

    const db = getPool();
    if (typeof ensureTables === 'function') {
      await ensureTables(db);
    }

    const [result, fields] = await db.query(rawSql);

    if (Array.isArray(result)) {
      const columns = fields ? fields.map(f => f.name) : (result[0] ? Object.keys(result[0]) : []);
      return res.status(200).json({
        status: 'success',
        ok: true,
        rows: result,
        data: result,
        result: result,
        columns,
        rowCount: result.length
      });
    }

    return res.status(200).json({
      status: 'success',
      ok: true,
      rows: [],
      data: [],
      columns: [],
      affectedRows: result.affectedRows || 0,
      message: `So'rov muvaffaqiyatli bajarildi (ta'sirlangan qatorlar: ${result.affectedRows || 0})`
    });
  } catch (err) {
    return res.status(400).json({
      status: 'error',
      error: err.sqlMessage || err.message || 'SQL bajarishda xatolik'
    });
  }
};
