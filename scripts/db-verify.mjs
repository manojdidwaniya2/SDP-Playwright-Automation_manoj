// Ad-hoc READ-ONLY DB verification demo.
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
  const [[ping]] = await conn.query('SELECT 1 AS ok, NOW() AS server_time, DATABASE() AS db');
  console.log('CONNECTED ->', JSON.stringify(ping));

  // Latest payment requests for practice 4-1 (what case 5 writes)
  const [mpr] = await conn.query(
    "SELECT mpr_id, practice_id, patient_id, patient_first_name, patient_last_name, transaction_amount, transaction_status, insert_datetime FROM mobile_payment_request WHERE practice_id='4-1' ORDER BY mpr_id DESC LIMIT 5",
  );
  console.log('\nLatest 4-1 mobile_payment_request rows:');
  console.table(mpr);

  // Distinct bill types per practice (case 3 ground truth)
  for (const p of ['4-2', '4-1', '2']) {
    const [bt] = await conn.query(
      'SELECT DISTINCT BT FROM patient WHERE practiceid=? AND BT IS NOT NULL AND BT<>"" ORDER BY BT',
      [p],
    );
    console.log(`\npractice ${p} DISTINCT BT:`, JSON.stringify(bt.map((r) => r.BT)));
  }
} finally {
  await conn.end();
}
