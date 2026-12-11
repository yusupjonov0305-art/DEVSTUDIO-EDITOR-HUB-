'use strict';

const { getPool, ensureTables } = require('./_db');

function makeSlug(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[oʻ‘’']/g, 'o')
    .replace(/[gʻ‘’']/g, 'g')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const url = new URL(req.url, 'http://localhost');

  try {
    const db = getPool();
    await ensureTables(db);

    if (req.method === 'GET') {
      const slug = makeSlug(url.searchParams.get('slug') || '');
      if (!slug) return res.status(400).json({ detail: "Slug ko'rsatilmadi." });

      const [rows] = await db.execute(
        'SELECT slug, name, query, updated_at FROM sql_projects WHERE slug = ?',
        [slug]
      );
      if (!rows.length) return res.status(404).json({ detail: 'Loyiha topilmadi.' });
      return res.status(200).json(rows[0]);
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const name = String(body.name || '').trim().slice(0, 120);
      const query = String(body.query || '');
      const slug = makeSlug(body.slug || name);

      if (!name || !slug) {
        return res.status(400).json({ detail: "Loyiha nomi yoki linki noto'g'ri." });
      }

      await db.execute(
        `INSERT INTO sql_projects (slug, name, query) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), query = VALUES(query)`,
        [slug, name, query]
      );

      return res.status(200).json({
        status: 'success',
        name,
        slug,
        url: `/p/${slug}`
      });
    }

    return res.status(405).json({ detail: 'Metod ruxsat etilmagan' });
  } catch (err) {
    return res.status(500).json({ detail: err.sqlMessage || err.message });
  }
};
