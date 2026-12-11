'use strict';

const { getPool } = require('./_db');

const MAX_ROWS = 500;
const FORBIDDEN_SQL = /\b(DROP\s+DATABASE|CREATE\s+DATABASE|ALTER\s+DATABASE|USE\s+|GRANT\s+|REVOKE\s+|SHUTDOWN)\b/i;

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') {
    return res.status(405).json({ status: 'error', message: 'Faqat POST ruxsat etilgan' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  const query = String(body.query || '').trim();

  if (!query) {
    return res.status(400).json({ status: 'error', message: "SQL so'rov bo'sh bo'lmasligi kerak." });
  }

  const blocked = query.match(FORBIDDEN_SQL);
  if (blocked) {
    return res.status(403).json({
      status: 'error',
      message: `Xavfsizlik sababli '${blocked[0].trim()}' buyrug'iga ruxsat berilmagan.`
    });
  }

  let conn;
  const started = Date.now();

  try {
    const pool = getPool();
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [results, fields] = await conn.query(query);
    await conn.commit();

    const tables = [];
    let affectedRows = 0;

    if (Array.isArray(results) && Array.isArray(fields) && fields.length > 0 && Array.isArray(fields[0])) {
      results.forEach((resItem, idx) => {
        if (Array.isArray(resItem) && fields[idx]) {
          tables.push({
            columns: fields[idx].map(f => f.name),
            rows: resItem.slice(0, MAX_ROWS)
          });
        } else if (resItem && typeof resItem.affectedRows === 'number') {
          affectedRows += resItem.affectedRows;
        }
      });
    } else if (Array.isArray(results) && Array.isArray(fields)) {
      tables.push({
        columns: fields.map(f => f.name),
        rows: results.slice(0, MAX_ROWS)
      });
    } else if (results && typeof results.affectedRows === 'number') {
      affectedRows += results.affectedRows;
    }

    return res.status(200).json({
      status: 'success',
      tables,
      affected_rows: affectedRows,
      time_ms: Date.now() - started,
      max_rows: MAX_ROWS
    });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    return res.status(200).json({
      status: 'error',
      message: err.sqlMessage || err.message
    });
  } finally {
    if (conn) conn.release();
  }
};
