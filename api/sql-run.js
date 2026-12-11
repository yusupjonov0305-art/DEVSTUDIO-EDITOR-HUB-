import { getConnection } from "./_db.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Faqat POST so'rov qabul qilinadi" });
  }

  const { sql } = req.body || {};
  if (!sql || !sql.trim()) {
    return res.status(400).json({ error: "SQL so'rov bo'sh!" });
  }

  let conn;
  const start = Date.now();
  try {
    conn = await getConnection();
    const [results, fields] = await conn.query(sql);
    const durationMs = Date.now() - start;

    const resultSets = [];

    if (Array.isArray(results)) {
      if (results.length > 0 && Array.isArray(results[0])) {
        // Multi-statement (bir nechta SQL buyruq ketma-ket)
        results.forEach((item, idx) => {
          if (Array.isArray(item)) {
            const setFields = Array.isArray(fields?.[idx]) ? fields[idx] : [];
            const cols =
              setFields.length > 0
                ? setFields.filter(Boolean).map((f) => f.name)
                : item[0]
                ? Object.keys(item[0])
                : [];
            resultSets.push({ columns: cols, rows: item });
          } else if (item && typeof item === "object") {
            resultSets.push({
              info: `Bajarildi: ${item.affectedRows ?? 0} ta qator ta'sirlandi.`,
            });
          }
        });
      } else if (results.length > 0 && typeof results[0] === "object" && !("affectedRows" in results[0])) {
        // Bitta SELECT natijasi
        const cols = Array.isArray(fields)
          ? fields.filter(Boolean).map((f) => f.name)
          : Object.keys(results[0]);
        resultSets.push({ columns: cols, rows: results });
      } else if (results.length === 0) {
        // Bo'sh SELECT natijasi
        const cols = Array.isArray(fields)
          ? fields.filter(Boolean).map((f) => f.name)
          : [];
        resultSets.push({ columns: cols, rows: [] });
      } else {
        // Bir nechta INSERT/UPDATE/CREATE natijasi
        results.forEach((item) => {
          resultSets.push({
            info: `Bajarildi: ${item?.affectedRows ?? 0} ta qator ta'sirlandi.`,
          });
        });
      }
    } else if (results && typeof results === "object") {
      // Bitta INSERT/UPDATE/CREATE natijasi
      resultSets.push({
        info: `Bajarildi: ${results.affectedRows ?? 0} ta qator ta'sirlandi.`,
      });
    }

    return res.status(200).json({ resultSets, durationMs });
  } catch (error) {
    return res.status(400).json({ error: error.message || "SQL xatoligi" });
  } finally {
    if (conn) await conn.end();
  }
}
