// READ-ONLY: list DB tables that look related to Patient Intake forms, with row counts and columns.
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', 'config', '.env') });
const conn = await mysql.createConnection({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER, password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME, connectTimeout: 8000,
});
try {
  const [tables] = await conn.query(
    `SELECT table_name AS t, table_rows AS n FROM information_schema.tables
      WHERE table_schema = DATABASE()
        AND (table_name LIKE '%form%' OR table_name LIKE '%intake%' OR table_name LIKE '%template%'
             OR table_name LIKE '%questionnaire%' OR table_name LIKE '%portal%' OR table_name LIKE '%code%')
      ORDER BY table_name`);
  for (const { t, n } of tables) {
    const [cols] = await conn.query(
      `SELECT column_name AS c FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = ? ORDER BY ordinal_position`, [t]);
    console.log(`${t} (~${n} rows): ${cols.map((x) => x.c).join(', ')}`);
  }
} finally { await conn.end(); }
