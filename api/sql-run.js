'use strict';

const { getPool, ensureTables } = require('./_db');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const startTime = Date.now();

  if (req.method !== 'POST') {
    return res.status(405).json({
      status: 'error',
      message: "Faqat POST so'rov qabul qilinadi"
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const rawSql = String(body.query || body.sql || '').trim();

    if (!rawSql) {
      return res.status(400).json({
        status: 'error',
        message: "SQL so'rov bo'sh!"
      });
    }

    const db = getPool();
    if (typeof ensureTables === 'function') {
      await ensureTables(db);
    }

    const [result, fields] = await db.query(rawSql);
    const timeMs = Date.now() - startTime;

    if (Array.isArray(result)) {
      const columns = fields
        ? fields.map(f => f.name)
        : (result[0] ? Object.keys(result[0]) : []);

      return res.status(200).json({
        status: 'success',
        time_ms: timeMs,
        tables: columns.length ? [{ columns, rows: result }] : []
      });
    }

    return res.status(200).json({
      status: 'success',
      time_ms: timeMs,
      tables: [{
        columns: ['Natija', 'Ta_sirlangan_qatorlar'],
        rows: [{
          Natija: 'So\'rov muvaffaqiyatli bajarildi',
          Ta_sirlangan_qatorlar: result.affectedRows || 0
        }]
      }]
    });
  } catch (err) {
    return res.status(400).json({
      status: 'error',
      message: err.sqlMessage || err.message || 'SQL bajarishda xatolik'
    });
  }
};
