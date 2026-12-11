'use strict';

const { getPool, ensureTables } = require('./_db');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const url = new URL(req.url, 'http://localhost');
  const type = url.searchParams.get('type') || 'projects';

  try {
    const db = getPool();
    await ensureTables(db);

    if (type === 'names') {
      if (req.method === 'GET') {
        const [rows] = await db.query(
          'SELECT id, full_name, note, created_at FROM names_book ORDER BY id DESC LIMIT 100'
        );
        return res.status(200).json(rows);
      }
      if (req.method === 'POST') {
        const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
        const fullName = String(body.full_name || '').trim().slice(0, 80);
        const note = String(body.note || '').trim().slice(0, 140);
        if (!fullName) return res.status(400).json({ error: 'Ismingizni kiriting!' });

        await db.execute('INSERT INTO names_book (full_name, note) VALUES (?, ?)', [fullName, note]);
        return res.status(201).json({ ok: true });
      }
      if (req.method === 'DELETE') {
        const id = Number(url.searchParams.get('id'));
        if (!id) return res.status(400).json({ error: 'ID topilmadi' });
        await db.execute('DELETE FROM names_book WHERE id = ?', [id]);
        return res.status(200).json({ ok: true });
      }
    }

    if (req.method === 'GET') {
      const [rows] = await db.query(
        'SELECT id, title, author, category, description, likes, created_at FROM projects ORDER BY id DESC LIMIT 60'
      );
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const title = String(body.title || '').trim().slice(0, 100);
      const author = String(body.author || '').trim().slice(0, 80);
      const category = String(body.category || 'Web').trim().slice(0, 40);
      const description = String(body.description || '').trim().slice(0, 300);

      if (!title || !author || !description) {
        return res.status(400).json({ error: "Barcha maydonlarni to'ldiring!" });
      }
      await db.execute(
        'INSERT INTO projects (title, author, category, description) VALUES (?, ?, ?, ?)',
        [title, author, category, description]
      );
      return res.status(201).json({ ok: true });
    }

    if (req.method === 'PATCH') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const id = Number(body.id);
      if (!id) return res.status(400).json({ error: "ID noto'g'ri" });
      await db.execute('UPDATE projects SET likes = likes + 1 WHERE id = ?', [id]);
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'DELETE') {
      const id = Number(url.searchParams.get('id'));
      if (!id) return res.status(400).json({ error: 'ID topilmadi' });
      await db.execute('DELETE FROM projects WHERE id = ?', [id]);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Metod ruxsat etilmagan' });
  } catch (err) {
    return res.status(500).json({ error: err.sqlMessage || err.message });
  }
};
