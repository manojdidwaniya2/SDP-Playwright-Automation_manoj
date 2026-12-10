"""SDP Patient Intake - Smart Agent landing list vs DATABASE
(Python port of tests/sdp/patient-intake-appointments.spec.ts)

Checks that, for a chosen date, the Smart Agent table on the Patient Intake
landing page lists exactly the right patients and shows the right details.

Expected data comes from the DB using the SAME SQL as the data generator
(pages/intake_queries.py, ported from utils/intakeQueries.ts, generated
from get_patient_intake_query): appointments on the date that are not
cancelled and have at least one published form matching their
procedure-code categories.

SETUP (not done by this suite): appointments are prepared with the data
generator (patient_intake_form_generator_v2.py, "Patient Intake Form"),
which moves existing appointments to today + N days. This suite only
READS the DB.

GATING: skips automatically when the DB is not configured or not reachable.

Config (env, optional):
    INTAKE_PRACTICE_ID    practice the data was prepared for (default 4-1)
    INTAKE_DAY_OFFSETS    day offsets from the DB's today, e.g. "0,1,2,3"
                          (past days: see AP-4)

Groups:
    AP-0. Precondition: the DB has seeded appointments
    AP-1. One test per day offset: UI list == DB list, field by field
    AP-2. Date range covering all offsets
    AP-3. "Today" / "Tomorrow" quick presets
    AP-4. Past dates cannot be selected (the calendar disables them)

KNOWN DATA-STATE MISMATCH (confirmed identical on a live run of
tests/sdp/patient-intake-appointments.spec.ts - the TS test fails the same
way right now, with the exact same patient names/times, not a conversion
bug): for the +1 day offset on this practice, two patients (Allen Allowed,
Manoj Didwaniya) each have TWO appointments on that date. The DB query
(ported faithfully from the data generator's SQL) returns one row per
appointment, but the live UI collapses same-day multi-appointment patients
into a single "N appointments" summary row instead of listing each
appointment separately. This is a genuine UI-vs-expected-shape mismatch in
the app/seed data today, not something to paper over by changing the
comparison logic - tests AP-1[+1], AP-2, and AP-3[Tomorrow] are expected to
fail until either the seed data changes or the UI's grouping behavior is
addressed.
"""
from __future__ import annotations

import os
import re
from datetime import date as date_cls, datetime

import pytest
from playwright.sync_api import Page, expect

from pages import db
from pages.dashboard_page import DashboardPage
from pages.intake_queries import intake_appointments_sql
from pages.login_page import LoginPage
from pages.patient_intake_page import PatientIntakePage

PRACTICE = os.environ.get("INTAKE_PRACTICE_ID", "4-1")
OFFSETS = [
    int(s.strip())
    for s in os.environ.get("INTAKE_DAY_OFFSETS", "0,1,2,3").split(",")
    if s.strip().lstrip("-").isdigit()
]

pytestmark = pytest.mark.skipif(
    not db.is_db_available(),
    reason="DB not configured/reachable (DB_* in config/.env)",
)


def _fmt_date(v) -> str:
    if not v:
        return "-"
    if isinstance(v, (datetime, date_cls)):
        d = v
    else:
        d = datetime.fromisoformat(str(v))
    return f"{d.month:02d}/{d.day:02d}/{d.year}"


def _db_date(offset: int) -> str:
    """Date string (MM/DD/YYYY) for today + offset, computed by the DB so it
    matches the SQL's CURDATE().
    """
    rows = db.query(
        "SELECT DATE_FORMAT(DATE_ADD(CURDATE(), INTERVAL %s DAY), '%%m/%%d/%%Y') AS d",
        (offset,),
    )
    return rows[0]["d"]


def _expected_for(offset: int) -> list[dict]:
    return db.query(intake_appointments_sql(PRACTICE, offset))


def _open_smart_agent(page: Page, username: str, password: str) -> PatientIntakePage:
    login = LoginPage(page)
    login.goto()
    login.login(username, password)
    try:
        DashboardPage(page).dismiss_welcome_modal()
    except Exception:
        pass
    intake = PatientIntakePage(page)
    intake.goto()
    expect(intake.heading).to_be_visible(timeout=30_000)
    assert intake.select_practice(PRACTICE), f"switch to practice {PRACTICE}"
    try:
        page.wait_for_load_state("networkidle")
    except Exception:
        pass
    expect(intake.date_picker_button).to_be_visible(timeout=20_000)
    return intake


def _same(a: str, b: str) -> bool:
    return re.sub(r"\s+", " ", a).strip() == re.sub(r"\s+", " ", b).strip()


def _compare(ui: list[dict[str, str]], db_rows: list[dict], expected_date: str | None = None) -> list[str]:
    """Compare the UI rows with the DB rows; returns a list of human-readable differences."""
    diffs: list[str] = []

    def key(name: str, time: str) -> str:
        return f"{name.strip().lower()}|{time.strip()}"

    ui_by_key = {key(r.get("Patient Name", ""), r.get("Appt Time", "")): r for r in ui}

    if len(ui) != len(db_rows):
        diffs.append(f"row count: UI shows {len(ui)}, DB expects {len(db_rows)}")

    for d in db_rows:
        name = f"{d['fname']} {d['lname']}".strip()
        label = f"{name} @ {d['appttime']}"
        k = key(name, str(d["appttime"]))
        row = ui_by_key.get(k)
        if not row:
            diffs.append(f"{label}: in DB but NOT shown in the UI")
            continue
        del ui_by_key[k]
        codes = ",".join(
            str(d.get(f"ProcCode{i}")).strip()
            for i in range(1, 8)
            if d.get(f"ProcCode{i}") and str(d.get(f"ProcCode{i}")).strip()
        )
        # The Phone column shows the patient's CELL number (what texts are
        # sent to), not patient.phone: observed on practice 4-1 where phone
        # is filled, cell is empty, and the UI shows "-".
        phone = d.get("cell") or "-"
        checks = [
            ("Appt Date", row.get("Appt Date", ""), _fmt_date(d.get("apptdate"))),
            ("Email", row.get("Email", ""), d.get("email") or "-"),
            ("Phone", row.get("Phone", ""), phone),
            ("Last Reach Out Date", row.get("Last Reach Out Date", ""), _fmt_date(d.get("last_contacted_date"))),
            ("Procedure Codes", row.get("Procedure Codes", ""), codes or "-"),
        ]
        for col, got, want in checks:
            if not _same(got or "", want):
                diffs.append(f'{label}: {col} UI="{got}" DB="{want}"')
        ui_forms = sorted(s.strip() for s in (row.get("Form Name") or "").split(",") if s.strip())
        db_forms = sorted(s.strip() for s in str(d.get("form_name") or "").split(",") if s.strip())
        if "|".join(ui_forms) != "|".join(db_forms):
            diffs.append(f'{label}: Form Name UI="{", ".join(ui_forms)}" DB="{", ".join(db_forms)}"')
        if expected_date and row.get("Appt Date") != expected_date:
            diffs.append(f"{label}: shown for date {row.get('Appt Date')}, filter was {expected_date}")

    for k in ui_by_key:
        diffs.append(f"{k}: shown in the UI but NOT expected from the DB")
    return diffs


class TestPatientIntakeSmartAgentListVsDatabase:
    def test_ap0_the_db_has_seeded_intake_appointments_for_at_least_one_checked_date(self):
        counts = []
        total = 0
        for o in OFFSETS:
            n = len(_expected_for(o))
            total += n
            counts.append(f"{'+' if o >= 0 else ''}{o}d ({_db_date(o)}): {n}")
        assert total > 0, (
            f"No eligible appointments for practice {PRACTICE} on any checked date "
            f"({'; '.join(counts)}). Prepare data with the data generator "
            "(Patient Intake Form) first."
        )

    @pytest.mark.parametrize("offset", [o for o in OFFSETS if o >= 0])
    def test_ap1_ui_list_and_details_match_the_database(
        self, offset: int, page: Page, sdp_username: str, sdp_password: str
    ):
        date = _db_date(offset)
        db_rows = _expected_for(offset)
        intake = _open_smart_agent(page, sdp_username, sdp_password)
        intake.filter_by_date_range(date)
        ui = intake.read_appointment_rows()
        diffs = _compare(ui, db_rows, date)
        assert diffs == [], f"differences for {date}: {diffs}"

    def test_ap2_a_date_range_covering_every_checked_day_lists_all_expected_patients_no_others(
        self, page: Page, sdp_username: str, sdp_password: str
    ):
        lo, hi = min(OFFSETS), max(OFFSETS)
        db_rows: list[dict] = []
        for o in range(lo, hi + 1):
            db_rows.extend(_expected_for(o))
        intake = _open_smart_agent(page, sdp_username, sdp_password)
        intake.filter_by_date_range(_db_date(lo), _db_date(hi))
        ui = intake.read_appointment_rows()
        diffs = _compare(ui, db_rows)
        assert diffs == [], f"differences for the date range: {diffs}"

    @pytest.mark.parametrize("preset,offset", [("Today", 0), ("Tomorrow", 1)])
    def test_ap3_quick_filter_lists_the_same_patients_as_the_database(
        self, preset: str, offset: int, page: Page, sdp_username: str, sdp_password: str
    ):
        db_rows = _expected_for(offset)
        intake = _open_smart_agent(page, sdp_username, sdp_password)
        intake.filter_by_preset(preset)
        ui = intake.read_appointment_rows()
        diffs = _compare(ui, db_rows, _db_date(offset))
        assert diffs == [], f"differences for preset {preset}: {diffs}"

    def test_ap4_past_dates_cannot_be_selected(
        self, page: Page, sdp_username: str, sdp_password: str
    ):
        intake = _open_smart_agent(page, sdp_username, sdp_password)
        before = intake.date_picker_button.inner_text().strip()
        intake.filter_by_date_range(_db_date(-1))
        after = intake.date_picker_button.inner_text().strip()
        assert after == before, "range label after trying to pick yesterday"
