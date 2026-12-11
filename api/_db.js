'use strict';

const mysql = require('mysql2/promise');

let pool;
let schemaReady = false;

function getPool() {
  if (!pool) {
    const host = String(process.env.TIDB_HOST || '').replace(/^https?:\/\//, '').trim();
    const port = Number(process.env.TIDB_PORT || 4000);
    const user = String(process.env.TIDB_USER || '').trim();
    const password = String(process.env.TIDB_PASSWORD || '').trim();
    const database = String(process.env.TIDB_DATABASE || 'test').trim();

    if (!host || !user || !password) {
      throw new Error("Serverda TIDB_HOST, TIDB_USER yoki TIDB_PASSWORD sozlanmagan!");
    }

    pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
      waitForConnections: true,
      connectionLimit: 5,
      multipleStatements: true,
      dateStrings: true,
      charset: 'utf8mb4'
    });
  }
  return pool;
}

async function ensureTables(db) {
  if (schemaReady) return;

  await db.query(`
    CREATE TABLE IF NOT EXISTS names_book (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(80) NOT NULL,
      note VARCHAR(140) DEFAULT '',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS projects (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(100) NOT NULL,
      author VARCHAR(80) NOT NULL,
      category VARCHAR(40) DEFAULT 'Web',
      description VARCHAR(300) NOT NULL,
      likes INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS sql_projects (
      slug VARCHAR(80) PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      query MEDIUMTEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  schemaReady = true;
}

module.exports = { getPool, ensureTables };
