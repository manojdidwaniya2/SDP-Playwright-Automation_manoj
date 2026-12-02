// READ-ONLY: Patient Intake form rows, to confirm what UI create/delete does in the DB.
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
const show = (t, rows) => { console.log('\n## ' + t); for (const r of rows) console.log(JSON.stringify(r)); };
try {
  const [[s]] = await conn.query("SELECT GROUP_CONCAT(DISTINCT status) st FROM sdp_form_master");
  console.log('statuses:', s.st);
  show('latest QA rows in sdp_form_master', (await conn.query("SELECT form_id, form_name, practiceid, status, template_source, group_id, userid, created_date FROM sdp_form_master WHERE form_name LIKE 'QA %' ORDER BY form_id DESC LIMIT 6"))[0]);
  show('their pages', (await conn.query("SELECT form_id, page_id, title, status, group_id, LEFT(page_data,120) pd FROM sdp_form_pages WHERE form_id IN (SELECT form_id FROM (SELECT form_id FROM sdp_form_master WHERE form_name LIKE 'QA %' ORDER BY form_id DESC LIMIT 3) x)"))[0]);
  show('practice 4-2 status counts', (await conn.query("SELECT status, template_source, COUNT(*) n FROM sdp_form_master WHERE practiceid='4-2' GROUP BY status, template_source"))[0]);
  show('responses sample', (await conn.query("SELECT form_id, page_id, patientid, practiceid, response_date, writeback_status FROM sdp_form_responses ORDER BY response_date DESC LIMIT 3"))[0]);
} finally { await conn.end(); }
