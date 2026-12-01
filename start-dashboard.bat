@echo off
cd /d %~dp0
if not exist .venv-dashboard python -m venv .venv-dashboard && .venv-dashboard\Scripts\python -m pip install -r dashboard\requirements.txt
start http://localhost:8765
.venv-dashboard\Scripts\python -m streamlit run dashboard/app.py --server.headless true --server.port 8765

