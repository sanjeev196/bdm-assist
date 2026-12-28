# BDM Assist
A mobile-first field sales project for Intersect. The backend uses Python 3.13, Pandas, SQLite, SQLAlchemy and FastAPI.

From the repository root in PowerShell with Python 3.13 installed, run

~~~powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m pytest -q
~~~
Run `.venv\Scripts\python.exe -m backend.ingest` to create data/bdm.sqlite3 and data/reports/quality.json. See DATA-PROFILE.md.
