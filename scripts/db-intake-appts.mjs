// READ-ONLY: what Patient Intake should list per date, per the generator's own query.
//   node scripts/db-intake-appts.mjs [practiceId] [fromDay] [toDay]
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { intakeAppointmentsSql } from '../utils/intakeQueries.ts';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', 'config', '.env') });
const [practice = '4-2', from = '0', to = '3'] = process.argv.slice(2);
const conn = await mysql.createConnection({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER, password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME, connectTimeout: 8000,
});
try {
  const [[now]] = await conn.query('SELECT CURDATE() AS d, NOW() AS n');
  console.log('DB today:', now.d, '| practice', practice);
  for (let d = Number(from); d <= Number(to); d++) {
    const [rows] = await conn.query(intakeAppointmentsSql(practice, d));
    console.log(`\n+${d} day(s): ${rows.length} patient row(s)`);
    for (const r of rows.slice(0, 8)) console.log(' ', r.patid, r.fname, r.lname, r.appttime, '|', r.email, '|', r.form_name);
  }
  const [any] = await conn.query("SELECT apptdate, COUNT(*) n FROM appointment WHERE practiceid=? AND apptdate BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY) GROUP BY apptdate ORDER BY apptdate", [practice]);
  console.log('\nraw appointments next 7 days:', JSON.stringify(any));
} finally { await conn.end(); }
