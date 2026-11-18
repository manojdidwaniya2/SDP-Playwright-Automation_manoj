import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';

// Load DB settings from config/.env (git-ignored). In CI these come from env.
dotenv.config({ path: path.resolve(__dirname, '..', 'config', '.env') });

/**
 * Minimal, READ-ONLY MySQL helper for the DB-backed Payments RCM checks.
 *
 * SAFETY: This helper only ever runs SELECT queries. It never writes. It also
 * fails soft — if the DB is not configured or not reachable (e.g. the AWS
 * internal host isn't resolvable from this machine), `isAvailable()` returns
 * false and the DB-backed tests skip instead of failing the suite.
 */

export interface DbConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

export function getDbConfig(): DbConfig | null {
  const host = process.env.DB_HOST;
  const user = process.env.DB_USER;
  const password = process.env.DB_PASSWORD;
  const database = process.env.DB_NAME;
  // All four are required; a blank password is allowed only if explicitly set.
  if (!host || !user || !database || password === undefined || password === '') {
    return null;
  }
  return {
    host,
    port: Number(process.env.DB_PORT || '3306'),
    user,
    password,
    database,
  };
}

let cachedAvailable: boolean | null = null;

/** Probe whether the DB is configured AND reachable (cached per process). */
export async function isDbAvailable(): Promise<boolean> {
  if (cachedAvailable !== null) return cachedAvailable;
  const cfg = getDbConfig();
  if (!cfg) {
    cachedAvailable = false;
    return false;
  }
  let conn: mysql.Connection | undefined;
  try {
    conn = await mysql.createConnection({ ...cfg, connectTimeout: 8000 });
    await conn.query('SELECT 1');
    cachedAvailable = true;
  } catch {
    cachedAvailable = false;
  } finally {
    await conn?.end().catch(() => {});
  }
  return cachedAvailable;
}

/** Run a read-only SELECT and return rows. Throws only on genuine query errors. */
export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const cfg = getDbConfig();
  if (!cfg) throw new Error('DB not configured (set DB_* in config/.env).');
  if (!/^\s*select\b/i.test(sql)) {
    throw new Error('db.query is read-only: only SELECT statements are allowed.');
  }
  const conn = await mysql.createConnection({ ...cfg, connectTimeout: 8000 });
  try {
    const [rows] = await conn.query(sql, params);
    return rows as T[];
  } finally {
    await conn.end().catch(() => {});
  }
}

/** Distinct bill types for a practice (case 3). Billtype column is `BT`. */
export async function getDistinctBillTypes(practiceId: string): Promise<string[]> {
  const rows = await query<{ BT: string }>(
    'SELECT DISTINCT BT FROM patient WHERE practiceid = ? AND BT IS NOT NULL AND BT <> ""',
    [practiceId],
  );
  return rows.map((r) => String(r.BT).trim()).filter(Boolean);
}

/** Sample patients (first/last name) for a practice (data-isolation case). */
export async function getPatientsForPractice(
  practiceId: string,
  limit = 10,
): Promise<{ FName: string; LName: string }[]> {
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  return await query<{ FName: string; LName: string }>(
    `SELECT FName, LName FROM patient WHERE practiceid = ? AND FName IS NOT NULL AND FName <> "" ORDER BY patid LIMIT ${safeLimit}`,
    [practiceId],
  );
}

/**
 * Max mpr_id in mobile_payment_request for a practice (case 5 baseline).
 *
 * NOTE: An individual "Send Payment Link" (Text2Pay / Email2Pay) from the
 * Payments Checkout writes to `mobile_payment_request` (practice_id, patient_id,
 * transaction_amount, token, ...), NOT to `patient_portal_msgs` (which is for
 * campaign/bulk outreach). Verified live against the SDP DB.
 */
export async function getMaxPaymentRequestId(practiceId: string): Promise<number> {
  const rows = await query<{ maxId: number | null }>(
    'SELECT MAX(mpr_id) AS maxId FROM mobile_payment_request WHERE practice_id = ?',
    [practiceId],
  );
  return Number(rows[0]?.maxId ?? 0);
}

/**
 * Poll mobile_payment_request for a NEW row (mpr_id greater than `sinceId`) for
 * the practice, up to `timeoutMs`. Returns the newest matching row or null.
 */
export async function waitForNewPaymentRequest(
  practiceId: string,
  sinceId: number,
  timeoutMs = 25000,
): Promise<Record<string, unknown> | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const rows = await query<Record<string, unknown>>(
      'SELECT * FROM mobile_payment_request WHERE practice_id = ? AND mpr_id > ? ORDER BY mpr_id DESC LIMIT 1',
      [practiceId, sinceId],
    );
    if (rows.length) return rows[0];
    await new Promise((r) => setTimeout(r, 2000));
  }
  return null;
}

/** Most recent patient_portal_msgs rows for a practice (case 5 verification). */
export async function getRecentPortalMsgs(
  practiceId: string,
  limit = 100,
): Promise<Record<string, unknown>[]> {
  // limit is interpolated as a bounded integer (not user input) to satisfy MySQL
  // placeholder limitations on LIMIT.
  const safeLimit = Math.max(1, Math.min(1000, Math.floor(limit)));
  return await query(
    `SELECT * FROM patient_portal_msgs WHERE practiceid = ? ORDER BY msg_id DESC LIMIT ${safeLimit}`,
    [practiceId],
  );
}
