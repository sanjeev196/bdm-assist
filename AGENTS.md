# BDM Assist agent instructions
Build a mobile-first field sales web app for Intersect's twelve BDMs covering Tamil Nadu outlets. Help BDMs prioritize and plan visits, prepare discussions, capture outcomes and track follow-ups. Keep field entry lightweight.

## Architecture and rules
Use Python 3.13 with a local .venv, Pandas, FastAPI, SQLAlchemy and SQLite with foreign keys enabled. Later use React, TypeScript, Vite and Tailwind. Prefer a single deployment container. Use deterministic rules, stable IDs and transactions. Preserve source CSVs, original remarks and unknown values. Keep legacy visits read-only and unverified. Treat territory assignment as inferred and shared coordinates as ambiguous. Distinguish attempted visits from completed conversations and imported facts from derived metrics. Never infer fraud from missed confirmation or apparent inactivity, or debt from billing and credit terms. Limit guided checklists to five primary items. Never contact supplied phone numbers. Keep retailer responses optional and restrict retailer data to the visit-specific public fields in GOALS.md.

## Resume and maintain
Before changes, read AGENTS.md, TASK.md, GOALS.md, PROGRESS.md, README.md and AI-USAGE.md in that order. Read MASTER-PROMPT.md for detailed scope and business rules. Then inspect the tree, Git status and recent commits. Reconcile documentation with code and resume the next pending task in the current milestone. Obtain direction before advancing milestones.
After each meaningful step, run relevant tests and record actual results in PROGRESS.md. Update GOALS.md for status changes, README.md for command changes, this file for conventions or architecture changes and AI-USAGE.md for AI-assisted work and validation. Use temporary databases for isolated tests. Commit verified logical stages locally. Keep secrets and generated artifacts out of Git. Push only with explicit permission.

Use backend.db.database for SQLite connections. Keep the four SQLAlchemy Core source tables separate from future edits. Import complete snapshots with python -m backend.ingest. Conflicting stored keys abort the transaction.
Keep intelligence derived in backend/intelligence.py. Compute ranks across full inferred territories before filtering. Preserve missing observations alongside zero values.
Read DECISIONS.md on resume and maintain it whenever meaningful product or architecture decisions change through all remaining milestones. Follow its maintenance section and distinguish provisional rules, implemented behaviour and planned work.
The frontend uses React, TypeScript, Vite and Tailwind in src. Keep planning dates in India calendar days. Use npm run check, npm run build and the isolated tests.browser workflow in README.md for interface changes.

## BDM-first interface
Use My Visits and Plan visit in the UI. Lead with the business change, why it matters and one useful next step. Hide calculations behind an optional explanation. Explain missing records separately from zero. Label imported and current activity, preserve exact remarks and keep private notes internal. Use readable India dates, Indian currency, visible keyboard focus, text alongside colour and touch-friendly controls. Check every changed flow at phone and desktop widths. Never claim human acceptance from automated tests.
Use E: temporary files as in README. Run npm run build before tests.browser. Each viewport imports into a temporary database. Never run simulated visit writes against the project database.
Keep preparation grounded in dated outlet evidence. Do not use classification or category alone as a conversation suggestion. Keep ranking assumptions separate from claims about purchases. Check keyboard focus on start and resume.
Keep corrections in backend/corrections.py as append-only internal events. Preserve explicit nulls and use the assigned BDM for changes and history. Never send correction data to a retailer. Official proposals do not change effective values.

For submission verification use python run.py from a clean checkout with Python 3.13 and Node 24. backend.review serves dist and API together on localhost port 8765. Keep data/review.sqlite3 ignored and continue using temporary databases for simulated writes.
