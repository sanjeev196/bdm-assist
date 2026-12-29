# BDM Assist

Plan a week of outlet visits, prepare for a conversation and track what was agreed. Start with the BDM's territory, then open an outlet to see the evidence behind its priority.

## Run the Intersect demo

Install Python 3.13 with pip and venv (`python` on PATH), Node.js 24 with npm 11, and use a modern browser. Allow internet access to PyPI and the npm registry, a writable checkout and a free localhost port 8765. From the repository root run

```sh
python run.py
```

When Uvicorn starts, open [BDM Assist](http://127.0.0.1:8765/). No account, API keys, separate server or manual data download required. The command creates .venv, installs dependencies, builds the UI, imports the four supplied synthetic CSVs in [data/raw](data/raw) and serves the UI and API together. Ctrl+C stops it. Repeat launches reinstall frontend dependencies and preserve your work in the ignored data/review.sqlite3. The launcher always uses this review database, even if BDM_DB is set. Use a fresh checkout for an empty activity log.

1. Select **Prakash M — Madurai**. Open **Outlets**, search **OA0673** and open **Karpagam Cellpoint**.
2. Check **High** priority and expand **View priority calculation** for 54.87 points. **Why follow up** and **Billing history** show ₹4.64 lakh recorded in February–April 2026. May–July have no rows. Ask what happened before drawing conclusions.
3. Choose **Plan visit**, pick a date and save. Open **My Visits** for that week. You can also start an unscheduled visit, save a draft and resume it.

## What I assumed

Territory matching approximates assignment. Legacy visits are unverified. The priority score helps decide what to review using the supplied reporting period. Gaps can raise priority even though missing records say nothing conclusive about orders. Recorded zero is a separate state. Shared coordinates cannot identify a counter and credit terms cannot establish outstanding debt.

## What I left out

I focused on preparing, recording and following up on a conversation. GPS alone cannot prove a conversation happened, so location evidence and retailer confirmation are deferred. Official corrections stay pending because there is no approval workflow. The BDM selector is for demonstration only. There is no login, production access control, offline sync, Docker image or management dashboard. Keep this local and use fictional entries.

## What I would do next

Pilot the visit flow with BDMs and check priority weights against actual outcomes, especially the effect of sparse records. Validate assignments, add authenticated roles and approvals, then test optional visit-specific retailer feedback with privacy safeguards. A missed response should carry no penalty.

See [the assignment](TASK.md), [AI usage](AI-USAGE.md), [decisions](DECISIONS.md) and [data inspection](DATA-PROFILE.md). The sections below are optional developer workflows.

## Windows setup

Run PowerShell in the repository root. On a fresh checkout with Python 3.13 on PATH, verify the version before creating the environment.

~~~powershell
python --version
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
~~~

If the Windows Store alias cannot run, the following alternative uses an existing working Python launcher with pip and installs a private interpreter under the project. Use this on a fresh checkout.

~~~powershell
py -m pip install --target .runtime uv
$env:UV_PYTHON_INSTALL_DIR="$PWD\.runtime\python"
.runtime\bin\uv.exe venv --managed-python --python 3.13.14 .venv
.runtime\bin\uv.exe pip install -r requirements.txt pip
~~~

## Run and test

~~~powershell
.venv\Scripts\python.exe -m backend.ingest
.venv\Scripts\python.exe -m pytest -q
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
~~~

Open [application health](http://127.0.0.1:8000/health), [database health](http://127.0.0.1:8000/health/db) or [API docs](http://127.0.0.1:8000/docs). Stop with Ctrl+C. The database endpoint checks foreign key enforcement and reads one row from each required table. It returns 503 if unavailable or unpopulated. Run tests in an environment permitting Windows asyncio loopback. They use temporary databases.

## Import contract

Supply all four CSVs together under data/raw with their original headers. The command reads them without editing, profiles and validates with Pandas, and creates data/bdm.sqlite3. To use another local database set $env:BDM_DB to a file path in an existing folder before ingestion and startup. The latest successful report is data/reports/quality.json. It contains local source information including remarks. Keep the report and database private and out of Git.

SQLAlchemy Core defines four source tables plus beat_plans, field_visits, conversation_topics, business_actions, action_history and outlet_corrections. FastAPI uses request-scoped SQLAlchemy sessions. Every engine connection enables foreign keys.

- bdms uses code as primary key and stores name, territory, phone, joined and flags.
- outlets uses code as primary key and stores identity, category, owner, contact, onboarding, credit kind and days, coordinates, raw and normalized master status, flags and inferred_bdm referencing bdms.
- billing uses outlet and month as a composite primary key with an outlet foreign key and nonnegative integer units and value.
- legacy_visits uses the supplied ID as primary key with BDM and outlet foreign keys, date, check-in, duration, purpose, original remarks, flags and a fixed legacy_unverified classification.

The importer trims outer whitespace except nonblank remarks. Unknown optional values remain NULL with flags and the original CSV retained. All copies of duplicate keys, invalid identifiers, orphan references and malformed billing records are rejected with reasons in JSON. Invalid file structures abort the run. Review the accepted, flagged and rejected counts after each import.

Each complete snapshot is compared by key in one SQLite transaction. New keys are inserted, identical rows skipped and changed stored rows cause rollback. Missing source rows never delete stored records. Do not use partial files as incremental updates. Use a separate database path to inspect a revised snapshot. Reconciliation of changed source snapshots is deferred. The report is published after commit, so rerun if report publication fails. The app exposes no history write routes.

Territory is inferred from unique town matches. Shared locations remain separate. COD differs from zero-day credit. Missing billing means no recorded row. Use July 2026 as the current snapshot reference, recomputed from valid months on import. Neither status nor billing establishes debt. Legacy entries cannot verify visits or conversations. No retailer was contacted. See [data inspection](DATA-PROFILE.md) for aliases, formats, anomalies and review counts.

## Intelligence API

Use the same ingestion and startup commands above. See [business rules and real examples](BUSINESS-RULES.md). All routes below use GET. The demo has no authentication. Keep it local since profiles include contact information.

| Route | Result |
|---|---|
| /api/bdms | Demo code, name and territory |
| /api/bdms/BDM001/summary | Counts, observed value, units, segment and priority distributions |
| /api/outlets?bdm_code=BDM001&limit=1 | First Chennai recommendation OA0159 with score 51.62 |
| /api/outlets/OA0006 | Contact, terms, status, quality, history, billing and priority with suggested focus |
| /api/outlets/OA0006/billing | Series and comparisons including null July observation |
| /api/outlets/OA0006/visits | Unverified history newest first |

List filters are bdm_code, territory, category, segment, priority and search (all words across code, name and town). Use canonical labels. Sort with sort=priority or value descending, name or code ascending. Both lists return total and items. Use offset from zero and limit 1–100 (default 25). Unknown identifiers return 404. Invalid pagination returns 422. Example summary excerpt follows.

~~~json
{"outlets":61,"month":"2026-07","latest_positive":21,"latest_value":26520000,"average_score":24.13}
~~~

The read service recomputes a snapshot using three bulk reads for intelligence. This suits the current dataset. The React client uses these responses directly.
Beat API under /api/bdms/{code}/plans supports GET with inclusive start and end (YYYY-MM-DD, 1–31 days), POST with outlet and day, PATCH /{id} with day and DELETE /{id}. FastAPI startup adds the table if missing.

## Run the field app

Use Node 24 and npm 11. After Python setup and ingestion above, start Uvicorn on port 8000. From the repository root in a second PowerShell window run the following. Skip npm ci if dependencies are already installed.

~~~powershell
npm ci
npm run dev -- --host 127.0.0.1
~~~

Open http://127.0.0.1:5173 (or the printed Vite port). Choose a demo BDM. Use Home, Outlets and My Visits. Switch using the account control. Vite proxies /api to port 8000. Keep both services local. No production login or deployment is included. See [decision record and demo script](DECISIONS.md).

For limited space on C, run these commands first in each PowerShell session to keep temporary files in the ignored workspace directory.

~~~powershell
New-Item -ItemType Directory -Force .runtime/tmp
$env:TEMP="$PWD\.runtime\tmp"
$env:TMP=$env:TEMP
$env:npm_config_cache="$PWD\.runtime\npm"
~~~

### Frontend checks

~~~powershell
npm run check
npm run build
.venv\Scripts\python.exe -m tests.browser
~~~


The browser test needs installed Edge and a current dist build. Each viewport uses fresh CSV imports on temporary SQLite and a local FastAPI static mount on port 18085. Keep screenshots in data/reports/m4 private. If memory is tight, set these in PowerShell before the commands above.

~~~powershell
$env:OPENBLAS_NUM_THREADS="1"
$env:GOMAXPROCS="2"
$env:GOMEMLIMIT="64MiB"
$env:RAYON_NUM_THREADS="2"
~~~

## Record a visit

Restart FastAPI after updating. Startup creates the additional tables. Open My Visits and choose Review & start, or start an unscheduled visit on a profile. Save draft before navigating away. Resume from Home or the profile. Record a reason for an attempt or a business outcome for a discussion. Use Actions to change dates or resolve work. No external messages are sent. For manual demos set $env:BDM_DB to a fresh local file path before ingestion and startup in the same shell. Finished visits persist.

Internal endpoints under /api/bdms/{code} include GET /work, POST /visits with a fresh client id, outlet and optional plan, PUT /visits/{id} with the draft or ?finish=true, and PATCH /actions/{id} with status, due and resolution. See /docs for schemas. /work includes private records for the selected demo BDM. Never expose it to retailers. Separate devices can overwrite an open draft. Work history is loaded as a whole for this demo.
For the exhaustive priority display audit, run npm run check and npm run build, then set $env:AUDIT_ALL="1" before .venv\Scripts\python.exe -m tests.browser. This caches the immutable imported snapshot within each temporary test run. Rendered sentences are saved under data/reports/m4. Remove-Item Env:AUDIT_ALL restores standard test mode.

### Phone preview
Keep the backend running on the laptop. On a trusted Wi-Fi network, start Vite with
`npm run dev -- --host 0.0.0.0` and open the laptop's Wi-Fi IPv4 address on port 5173
from the phone. Use the Wi-Fi address from ipconfig if Vite lists multiple adapters.
The browser workflow removes crypto.randomUUID to cover this HTTP preview.

## Milestone 5 · Internal corrections

Open Outlet details & corrections. Only the inferred BDM can edit or see the correction history. Blank inputs explicitly clear an existing value. Use a pair of decimal coordinates or clear both. Preferred hours are a short free-text scheduling hint. Status, category and credit require a proposal and a reason. Requests remain pending. No approval interface or retailer access exists.

For an isolated phone demo, stop the previous backend first. In a dedicated PowerShell window at the project root set the temporary directories from the setup above. The commands below create a separate phone demo database if needed.

~~~powershell
$env:BDM_DB="$PWD\.runtime\correction-demo.sqlite3"
if (!(Test-Path $env:BDM_DB)) { .venv\Scripts\python.exe -m backend.ingest }
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
~~~

Check startup succeeded. In another terminal use npm run dev -- --host 0.0.0.0 and open the printed Wi-Fi URL on a trusted network. Choose Prakash M and OA0673. This is an unauthenticated internal demo over HTTP. Use synthetic values only. Stop both processes and close the dedicated shell when finished. Never expose the app publicly.
