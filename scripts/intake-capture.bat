@echo off
cd /d %~dp0..
echo Running Patient Intake tests with network capture (about 30 min)...
if exist reports\intake-capture rmdir /s /q reports\intake-capture
call npx playwright test tests/sdp/patient-intake.spec.ts tests/sdp/patient-intake-flows.spec.ts tests/sdp/patient-intake-mutations.spec.ts tests/sdp/patient-intake-db.spec.ts --project=chromium --workers=1 --retries=0 --trace=on --output=reports/intake-capture/traces --reporter=line
.venv-dashboard\Scripts\python scripts\extract-api-calls.py reports\intake-capture\traces reports\intake-capture
start reports\intake-capture\api-calls.html

