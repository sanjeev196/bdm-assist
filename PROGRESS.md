# Development handover

## Milestone 1 in progress
Read the assignment and specification. TASK.md is populated and cf84182 already tracks the original files. Independently scanned all headers, distributions and row counts with csv.DictReader. Found 12 BDMs, 820 outlets, 2,142 unique outlet-months (41 explicit zero pairs), 5,904 visits and 20 shared pairs. Recorded initial file hashes for comparison.
The WindowsApps interpreter was inaccessible inside the sandbox. Installed managed CPython 3.13.14 locally under .runtime via uv and verified .venv imports. Four parser tests passed with .venv\Scripts\python.exe -m pytest -q.
Next implement row validation, reporting and transactional import, then the health API.

## Import verified
Implemented backend.clean, profile, db and ingest with SQLAlchemy Core, Pandas and SQLite. First import inserted 12 BDMs, 820 outlets, 2,142 bills and 5,904 legacy visits. Two repeat runs added zero. All 820 assignments inferred. Zero rejections. See DATA-PROFILE.md and data/reports/quality.json. Independent SQLite queries returned integrity ok, no foreign key violations and matching counts. Compared every remark and all four SHA-256 hashes to source. Eight tests passed, most recently in 6.08s, including isolated rollback and rejection tests. Next add FastAPI sessions and health endpoints and verify via Uvicorn.

## Milestone 1 complete
Local checkpoints 2791648 and 4752c6f cover parsing and ingestion. Added FastAPI sessions and health checks. The sandbox blocked Windows asyncio socket initialization. Outside the sandbox, .venv\Scripts\python.exe -m pytest -q passed all 9 tests in 7.30s with one Starlette/AnyIO deprecation warning. pip check found no broken requirements. Uvicorn on 127.0.0.1 port 18081 returned HTTP 200 and {"status":"ok"} for /health and /health/db. TestClient confirmed 503 before ingestion. Stopped test processes. Git diff against cf84182 showed no raw changes.
Next action is to await authorization for Milestone 2. Then review the aliases, assignment exceptions and billing assumptions in DATA-PROFILE.md with the user before settling priority weights. No scoring or frontend work started.

## Milestone 2 intelligence verified
Rechecked all supplied counts against SQLite. Snapshot covered 820 outlets, including 5 with short gaps requiring review. Three tests passed with .venv\Scripts\python.exe -m pytest tests/test_intelligence.py -q. Next expose and validate read APIs.
Milestone 2 complete. Service checkpoint 4c6c456. All six read routes returned 200 against the real database through TestClient. Verified 820 profiles, 286 cross-territory visits, independent Chennai totals and seven traces in BUSINESS-RULES.md. Full pytest suite passed twice (13 tests, latest 12.48s, one Starlette/AnyIO warning). No schema changes. Next await authorization for Milestone 3 and review provisional thresholds with the user before integrating ranked cards.

## Milestone 3 in progress
Scoring reviewed, no weights changed. Plan API and decision record implemented. Full tests initially interrupted by C drive capacity. Using TEMP and TMP under .runtime/tmp on E yielded 14 passes in 7.04s. Next build React screens and verify in Edge.
Milestone 3 complete. 43e6dd3 records planning and decision history. npm run check and npm run build passed (662.25 kB JS chunk warning, ignored Lucide directives). Edge tests.browser passed 390x844 and 1440x960 with a database copy. Selected Sundar R, searched OA0159, read profile, planned Dec 28 2026, moved to Dec 29, refreshed, verified, removed and switched to Madurai. Checked OA0148 zero and OA0540 missing. Real FastAPI startup and plan GET returned 200 with 12/820/2142/5904 source counts, zero plans and no FK errors. C drive reported zero free space. Use README workspace TEMP settings. Next await Milestone 4 direction. Maintain DECISIONS.md.

## Milestone 4 underway
Implemented visit, topic, action and history storage and guarded plan transitions. Corrected duplicate private fields in the draft response mapping after a test failure. Rerun of pytest passed 15 tests in 10.59s including rollback, repeated ingestion and draft recovery. Next implement the guided UI and test both viewports.
## Milestone 4 verification
316c8e7 added backend storage. The final pytest run passed all 15 tests in 10.74s with one Starlette deprecation warning. npm run check and npm run build passed (679.37 kB JS, Lucide directive and chunk warnings). tests.browser used separate fresh CSV imports for Edge 390x844 and 1440x960. Both passed planned discussion, draft reload, issue, agreed action, linked follow-up, completion, closure, return planning, switching and missing versus zero billing. OA0159 retained 51.62 points. Screenshots are in data/reports/m4. No test visits entered the project database.
Next action is to collect human feedback on the revised briefing and wait for Milestone 5 authorization. No retailer verification or master edits implemented.

## Milestone 4 follow-up audit
Baseline e109622 passed the isolated browser workflow plus a temporary OA0673 first-pass harness, comparing OA0148, OA0002, OA0036 and OA0816 on both widths. Reproduced unsupported decline and draft scroll jump. Screens under data/reports/m4 use before390, after390, draft-before390 and draft-after390 plus 1440 variants. D18 and D19 in DECISIONS.md contain the evidence.
After revision pytest passed 15 tests in 10.45s (Starlette warning), npm run check passed and npm run build passed (680.91 kB chunk and Lucide warnings). python -m tests.browser passed 390x844 and 1440x960 Edge with independent fresh imports. Checked keyboard activation, draft focus and recovery, score and source, explicit zero, sparse history, comparable declines, filter and empty results, planning, attempts, saved outcomes and actions. No human sign-off. No changes to score policy. Next collect field feedback on the new briefing and decide whether record gaps warrant a separate review queue. Await authorization before Milestone 5.

## M4 priority label refinement
D20 implemented. Pytest passed 15 tests in 11.88s with the existing Starlette warning. npm run check and npm run build passed with Lucide directive and bundle size warnings. Isolated Edge AUDIT_ALL mode verified 820 rendered sentences at each of 390x844 and 1440x960, including one sentence, placement, width and matching score category. Inspected OA0307, OA0521, OA0673, OA0002, OA0148, OA0807, OA0036, OA0816 and OA0008. Recalculation matched 388 Low, 397 Medium and 35 High. Next collect developer feedback on the sentences and decide whether to revisit gap weighting separately. Await direction before M5.

## Milestone 4 phone LAN preview fix
Opening an outlet called crypto.randomUUID during render. The phone's HTTP origin does
not expose that method. Visit IDs are now generated on demand with getRandomValues,
and retries reuse the same ID. Added a regression setup to exercise both isolated
browser viewports without randomUUID. TypeScript and production build passed with
existing bundle warnings. The isolated browser runner failed twice before Edge with
"Test server failed to start". Phone confirmation and the verified local checkpoint
are pending. Refresh the LAN preview and open an outlet to confirm the fix.

## M5 outlet correction slice complete
The developer confirmed the profile and priority explanation on LAN HTTP. No physical-phone draft creation, resumption or correction acceptance is claimed. The previous runner startup issue did not recur. Initial correction test passed in 3.95s. After fixing the proposal selector, all 16 pytest tests passed in 14.81s including forced rollback and shared locations. npm run check and npm run build passed with Lucide and 686.21 kB bundle warnings. python -m tests.browser passed fresh imports at 390x844 and 1440x960 including keyboard validation, pending status, refresh, audit, visit drafts and actions. The existing LAN workaround and randomUUID regression were left in the working tree. Prepared .runtime/correction-demo.sqlite3 and verified its health and empty history. Production data was not used for simulated writes.
Next test OA0673 manually in the isolated LAN demo and await direction before GPS evidence or retailer confirmation. No approval workflow exists.

## Billing chart labels
Phone feedback on OA0294 identified ambiguous blank columns. The chart now labels Mar and Apr Missing and Feb ₹0 directly under the months, and removes the shaded tooltip cursor. Raw data and scoring are unchanged. The regression targets both viewports in the isolated browser workflow.

## Intersect release freeze
Preserved and included the existing LAN UUID fallback and zero/missing chart work. Tested python run.py on Windows with Python 3.13.14 on PATH and Node 24.15.0 in a fresh git checkout-index export under .runtime/submission. Started with only raw CSVs in data, no environment, dependencies, build or database in the checkout. Package caches could be reused. A redundant earlier checkout lost the port race. Confirmed the serving process came from submission and compared all launch sources and CSVs with the working tree after newline normalization. Verified /health/db, 12 BDMs, 820 outlets, 2142 billing rows, 5904 imported visits and zero new activity. Edge at 390 and 1440 selected Prakash M in Madurai, searched OA0673, opened Karpagam Cellpoint, checked High, 54.87, ₹4.64 lakh, three missing months and navigated to My Visits on port 8765. Stopped the test server.

Clean environment pytest passed 16 tests in 23.31s. npm run check and npm run build passed. Starlette deprecation and Lucide directive and bundle warnings remain. Initial browser runs timed out locating Missing under the chart axis group. Inspected SVG text, switched the regression to visible tspan labels and reran python -m tests.browser successfully on isolated databases at 390x844 and 1440x960 including visit, correction and chart checks. No scoring change. No remote configured. Keep features frozen pending submission.
