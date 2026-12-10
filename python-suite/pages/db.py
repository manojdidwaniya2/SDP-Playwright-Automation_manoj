"""Minimal, READ-ONLY MySQL helper for the DB-backed checks (Patient Intake,
Payments RCM).

Python port of utils/db.ts.

SAFETY: This helper only ever runs SELECT (or WITH...SELECT) queries. It
never writes. It also fails soft - if the DB is not configured or not
reachable (e.g. the AWS internal host isn't resolvable from this machine),
is_db_available() returns False and the DB-backed tests skip instead of
failing the suite.
"""
from __future__ import annotations

import os
import re
import time
from dataclasses import dataclass
from typing import Any

import pymysql
import pymysql.cursors


@dataclass
class DbConfig:
    host: str
    port: int
    user: str
    password: str
    database: str


def get_db_config() -> DbConfig | None:
    host = os.environ.get("DB_HOST")
    user = os.environ.get("DB_USER")
    password = os.environ.get("DB_PASSWORD")
    database = os.environ.get("DB_NAME")
    # All four are required; a blank password is allowed only if explicitly set.
    if not host or not user or not database or password is None or password == "":
        return None
    return DbConfig(
        host=host,
        port=int(os.environ.get("DB_PORT", "3306")),
        user=user,
        password=password,
        database=database,
    )


_cached_available: bool | None = None


def is_db_available() -> bool:
    """Probe whether the DB is configured AND reachable (cached per process)."""
    global _cached_available
    if _cached_available is not None:
        return _cached_available
    cfg = get_db_config()
    if not cfg:
        _cached_available = False
        return False
    try:
        conn = pymysql.connect(
            host=cfg.host,
            port=cfg.port,
            user=cfg.user,
            password=cfg.password,
            database=cfg.database,
            connect_timeout=8,
        )
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        finally:
            conn.close()
        _cached_available = True
    except Exception:
        _cached_available = False
    return _cached_available


def query(sql: str, params: tuple | list = ()) -> list[dict[str, Any]]:
    """Run a read-only SELECT and return rows as a list of dicts. Raises only
    on genuine query errors.
    """
    cfg = get_db_config()
    if not cfg:
        raise RuntimeError("DB not configured (set DB_* in config/.env).")

    # Read-only guard. Accepts SELECT and CTE (`WITH ... SELECT`) queries.
    # MySQL 8 also allows `WITH ... UPDATE/DELETE`, so the statement is
    # additionally screened for DML keywords and for stacked statements.
    trimmed = re.sub(r";\s*$", "", sql.strip())
    starts_read_only = bool(re.match(r"^(select|with)\b", trimmed, re.IGNORECASE))
    has_dml = bool(
        re.search(
            r"\b(insert|update|delete|replace|merge|drop|alter|truncate|create|rename|grant|revoke|call|load|lock|handler|do)\s",
            trimmed,
            re.IGNORECASE,
        )
    )
    is_stacked = ";" in trimmed
    if not starts_read_only or has_dml or is_stacked:
        raise RuntimeError(
            "db.query is read-only: only single SELECT / WITH...SELECT statements are allowed."
        )

    conn = pymysql.connect(
        host=cfg.host,
        port=cfg.port,
        user=cfg.user,
        password=cfg.password,
        database=cfg.database,
        connect_timeout=8,
        cursorclass=pymysql.cursors.DictCursor,
    )
    try:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            return list(cur.fetchall())
    finally:
        conn.close()


def get_distinct_bill_types(practice_id: str) -> list[str]:
    """Distinct bill types for a practice (case 3). Billtype column is `BT`."""
    rows = query(
        'SELECT DISTINCT BT FROM patient WHERE practiceid = %s AND BT IS NOT NULL AND BT <> ""',
        (practice_id,),
    )
    return [str(r["BT"]).strip() for r in rows if str(r["BT"]).strip()]


def get_patients_for_practice(practice_id: str, limit: int = 10) -> list[dict[str, Any]]:
    """Sample patients (first/last name) for a practice (data-isolation case)."""
    safe_limit = max(1, min(500, int(limit)))
    return query(
        f'SELECT FName, LName FROM patient WHERE practiceid = %s AND FName IS NOT NULL '
        f'AND FName <> "" ORDER BY patid LIMIT {safe_limit}',
        (practice_id,),
    )


def get_max_payment_request_id(practice_id: str) -> int:
    """Max mpr_id in mobile_payment_request for a practice (case 5 baseline).

    NOTE: An individual "Send Payment Link" (Text2Pay / Email2Pay) from the
    Payments Checkout writes to `mobile_payment_request` (practice_id,
    patient_id, transaction_amount, token, ...), NOT to
    `patient_portal_msgs` (which is for campaign/bulk outreach). Verified
    live against the SDP DB.
    """
    rows = query(
        "SELECT MAX(mpr_id) AS maxId FROM mobile_payment_request WHERE practice_id = %s",
        (practice_id,),
    )
    value = rows[0].get("maxId") if rows else None
    return int(value) if value is not None else 0


def wait_for_new_payment_request(
    practice_id: str, since_id: int, timeout_s: float = 25.0
) -> dict[str, Any] | None:
    """Poll mobile_payment_request for a NEW row (mpr_id greater than
    since_id) for the practice, up to timeout_s. Returns the newest
    matching row or None.
    """
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        rows = query(
            "SELECT * FROM mobile_payment_request WHERE practice_id = %s AND mpr_id > %s "
            "ORDER BY mpr_id DESC LIMIT 1",
            (practice_id, since_id),
        )
        if rows:
            return rows[0]
        time.sleep(2)
    return None


def get_recent_portal_msgs(practice_id: str, limit: int = 100) -> list[dict[str, Any]]:
    """Most recent patient_portal_msgs rows for a practice (case 5 verification)."""
    # limit is interpolated as a bounded integer (not user input) to satisfy
    # MySQL placeholder limitations on LIMIT.
    safe_limit = max(1, min(1000, int(limit)))
    return query(
        f"SELECT * FROM patient_portal_msgs WHERE practiceid = %s ORDER BY msg_id DESC LIMIT {safe_limit}",
        (practice_id,),
    )
