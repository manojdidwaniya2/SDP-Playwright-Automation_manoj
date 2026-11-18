"""
Insert a "Module" column into the API Team Tasks sheet.

Module names are the live SDP module display names taken from
GET /api/v1/user-management/roles (permissions with category "Module Access")
on sdp.sikkasoft.com. Rows whose endpoints are not owned by a single module
are labelled "Platform (...)" with the area in brackets.

Reads the original workbook and writes a new file; the original is untouched.
"""
from copy import copy
from pathlib import Path

import openpyxl

SRC = Path(r"C:\Users\manoj.didwaniya\Downloads\SDP_API_Team_Tasks excel.xlsx")
DST = SRC.with_name("SDP_API_Team_Tasks_with_Module.xlsx")

# Task id -> module attribution (verified against the live app, see
# docs/api-task-module-mapping.md)
MODULES = {
    "API-01": "Smart Scheduling; Voice Agent; Fee Optimization; AI Clinical Scribe (Perio Chart)",
    "API-02": "AI Clinical Scribe (Perio Chart add-on)",
    "API-03": "Insurance Verification",
    "API-04": "Platform (Auth / JumpCloud, infra)",
    "API-05": "Platform (repo hygiene)",
    "API-06": "Platform (dormant router)",
    "API-07": "Settings (Users & roles); Payments (RCM)",
    "API-08": "Platform (API docs)",
    "API-09": "Platform (all modules)",
    "API-10": "Platform (Auth / session)",
    "API-11": "Settings (Users & roles)",
    "API-12": "Settings (Users & roles)",
    "API-13": "Admin Console (hierarchy, control tower, policy packs)",
    "API-14": "AI Clinical Scribe (Perio Chart, Patient Documents); Morning Huddle; "
              "ROI Report; Website Builder; AI Cockpit (Live Atlas)",
    "API-15": "Platform (all modules); Settings (Users & roles)",
    "API-16": "Settings (Users & roles)",
    "API-17": "AI Cockpit (Live Atlas)",
    "API-18": "Platform (all modules)",
    "API-19": "Platform (Auth / V4 and RL proxy)",
    "API-20": "Payments (RCM) - onboarding / Payrix",
    "API-21": "Platform (S3); Patient Intake; Website Builder; AI Clinical Scribe",
    "API-22": "Platform (Auth / JumpCloud)",
    "API-23": "Website Builder (SEO)",
    "API-24": "Owner Projection (not in live module list); Settings (Users & roles); "
              "AI Clinical Scribe (Perio Chart)",
    "API-25": "Platform (Auth / session)",
    "API-26": "AI Clinical Scribe (Ambient Scribe, Voice Perio)",
    "API-27": "Platform (Auth / password reset)",
    "API-28": "Platform (Auth / password reset); Settings (Users & roles)",
    "API-29": "Platform (Auth / token signing)",
    "API-30": "Platform (all PHI routes); AI Clinical Scribe; Patient Intake",
    "API-31": "AI Clinical Scribe",
    "API-32": "Platform (Auth / Notification Bridge)",
    "API-33": "Platform (all modules)",
    "API-34": "Platform (all modules)",
    "API-35": "Platform (all modules)",
    "API-36": "Platform (all modules); Website Builder; Patient Intake",
    "API-37": "Website Builder; AI Clinical Scribe (Perio Chart, Patient Documents)",
    "API-38": "Platform (Support notify)",
    "API-39": "Platform (CI/CD)",
    "API-40": "Platform (dependencies)",
    "API-41": "Platform (CI test suite)",
    "API-42": "Platform (runtime checks); Smart Scheduling (public booking)",
    "API-43": "Payments (RCM) - Payrix webhook",
    "API-44": "Platform (all modules)",
}

wb = openpyxl.load_workbook(SRC)
ws = wb["API Team Tasks"]

ws.insert_cols(2)
header = ws.cell(1, 1)
cell = ws.cell(1, 2)
cell.value = "Module"
cell.font = copy(header.font)
cell.fill = copy(header.fill)
cell.border = copy(header.border)
cell.alignment = copy(header.alignment)
ws.column_dimensions["B"].width = 46

missing = []
for row in range(2, ws.max_row + 1):
    task = ws.cell(row, 1).value or ""
    task_id = task.split()[0] if task else ""
    module = MODULES.get(task_id)
    if module is None:
        missing.append((row, task_id))
        continue
    target = ws.cell(row, 2)
    target.value = module
    target.alignment = copy(ws.cell(row, 1).alignment)

wb.save(DST)
print(f"wrote {DST}")
print(f"rows filled: {ws.max_row - 1 - len(missing)}")
if missing:
    print(f"unmapped rows: {missing}")
