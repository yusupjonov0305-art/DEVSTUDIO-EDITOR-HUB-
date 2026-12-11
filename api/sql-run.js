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

    const [result] = await db.query(rawSql);
    const timeMs = Date.now() - startTime;
    const tables = [];

    // Agar bir nechta SQL buyruq (CREATE + INSERT + SELECT) yuborilgan bo'lsa
    const packets = Array.isArray(result) && Array.isArray(result[0]) ? result : [result];

    for (const item of packets) {
      if (Array.isArray(item)) {
        if (item.length > 0 && item[0] && typeof item[0] === 'object') {
          tables.push({
            columns: Object.keys(item[0]),
            rows: item
          });
        }
      } else if (item && typeof item === 'object' && 'affectedRows' in item) {
        tables.push({
          columns: ['Holat', 'Ta_sirlangan_qatorlar'],
          rows: [{
            Holat: 'Muvaffaqiyatli bajarildi',
            Ta_sirlangan_qatorlar: item.affectedRows || 0
          }]
        });
      }
    }

    return res.status(200).json({
      status: 'success',
      time_ms: timeMs,
      tables
    });
  } catch (err) {
    return res.status(400).json({
      status: 'error',
      message: err.sqlMessage || err.message || 'SQL bajarishda xatolik'
    });
  }
};
