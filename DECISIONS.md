# BDM Assist decision record

Use this alongside [the assignment](TASK.md), [source inspection](DATA-PROFILE.md) and [formulas and traces](BUSINESS-RULES.md). Implemented describes software behaviour. Provisional means the business interpretation still needs field review. Alternatives below are comparisons made in this review unless the project history records an earlier choice. They are not claims of prototype trials.

## Milestone 1

### D01 · Clean once and retain evidence · Implemented

**Problem and evidence** — The same territory appears as Cbe and Coimbatore. Forty spellings cover twelve territories. Nine master names are missing and names recur.
**Choice and rationale** — Use explicit aliases, strict codes and deterministic parsing in backend/clean.py and backend/ingest.py. Manual CSV edits would lose reproducibility. Name joins could combine different outlets.
**Limit and check** — New aliases require review. tests/test_clean.py exercises formats and tests/test_import.py checks unknown towns, rejected keys and exact remarks. Original hashes were compared during M1.

### D02 · Preserve unknowns · Implemented

**Problem and evidence** — There are 41 explicit zero bills and 2,778 absent outlet-months. COD, zero-day terms and blank credit all occur.
**Choice and rationale** — Retain NULL for missing fields, separate COD from numeric terms, flag invalid phones and keep original files. Filling blanks with zero would invent observations. Monthly billing cannot establish debt.
**Limit and check** — Some contacts remain unusable. Parser and import tests check COD, zero, malformed phones and 89 unknown outlet phones. backend/profile.py records source frequencies and backend/ingest.py reports row reasons.

### D03 · Local transactional storage · Implemented

**Problem and evidence** — The assignment sets a fifteen-minute startup limit. The source has only 8,878 rows and later edits must survive reloads.
**Choice and rationale** — SQLite with SQLAlchemy Core, foreign keys and one snapshot transaction avoids a separate server. Compared with rebuilding tables, inserting only new keys and aborting conflicts protects later user data.
**Limit and check** — Single-writer contention and revised snapshots need consideration before deployment. backend/db.py and ingest.persist are covered by duplicate, FK, rollback and repeat-import tests. tests/test_api.py checks readiness before and after import. No production load test.

### D04 · Inferred territory and ambiguous location · Implemented, provisional mapping

**Problem and evidence** — 286 visits disagree with inferred ownership. Forty outlets share coordinates and 108 lack GPS.
**Choice and rationale** — ingest.convert and prepare match only unique canonical territories, retain recorded BDMs and flag shared coordinates. GPS merging or deriving ownership from the last visitor would discard conflicting evidence.
**Limit and check** — Assignment is a discovery default. Ownership and presence remain unverified. Snapshot tests check 820 assignments, 20 shared pairs and ambiguous mappings. Recommendation tests count mismatches.

## Milestone 2

### D05 · Separate historical clocks · Implemented, provisional aggregate treatment

**Problem and evidence** — Billing ends in July 2026 and visits end July 31. Comparing to today's date would add unobserved inactivity.
**Choice and rationale** — intelligence.snapshot derives separate maxima. billing retains null monthly evidence and uses zero contributions in calendar averages instead of averaging only reported rows. A missing comparison or zero base suppresses percentage growth.
**Limit and check** — Incomplete feeds can exaggerate declines. tests/test_intelligence.py covers gaps and denominators. OA0006 has unknown July change but a 53.13% observed three-month decline.

### D06 · Legacy history provides context · Implemented

**Problem and evidence** — The assignment questions log reliability. There are 474 closure remarks, 436 owner absences and 2,262 blanks.
**Choice and rationale** — intelligence.history counts these separately, preserving original text and recorded recency. Counting all entries as conversations or mining promises from notes would overstate evidence.
**Limit and check** — Even an unsuccessful attempt can lower attention points. Availability prompts offset this limitation. tests/test_recommendations.py checks OA0023 and unverified classification. No inference of fraud or commitments.

### D07 · Behaviour alongside master status · Implemented, provisional

**Problem and evidence** — 168 Active outlets lack rows. OA0011 bills despite Inactive status.
**Choice and rationale** — intelligence.recommend keeps independent signals and one ordered segment, with eligibility advice for Hold and Inactive. Replacing official status with inferred behaviour could imply permission to sell. A seventh review fallback covers short gaps.
**Limit and check** — Thresholds need BDM feedback. Segment precedence and status tests plus the five cases in BUSINESS-RULES.md check the implementation. No sales impact has been established.

### D08 · Explainable ranking · Implemented, provisional

**Problem and evidence** — The BDM needs reasons to spend scarce visit time. One large bill could dominate a raw currency ranking.
**Choice and rationale** — intelligence.percentiles and recommend combine territory midranks, decline, reactivation and recorded attention with weights 30/25/25/20. Suppress overlapping decline points. Category shapes prompts only. Compared with a learned model, these rules can be traced without verified training outcomes.
**Limit and check** — Relative ranks vary by territory. See BUSINESS-RULES.md for the ceiling and distribution. tests/test_intelligence.py checks ties and overlap. Seven real traces verify examples, not optimality.

### D09 · Shared read services · Implemented

**Problem and evidence** — 820 profiles need consistent list and detail explanations.
**Choice and rationale** — backend/api.py uses typed FastAPI responses and intelligence.snapshot bulk reads before filtering. Per-card SQL or browser scoring could add queries or inconsistent ranks.
**Limit and check** — Requests recompute the snapshot. No distributed cache or secure login. tests/test_recommendations.py checks pagination, ranking, unknown IDs, serialization and Chennai totals.

## Milestone 3

### D10 · Persist planned intent · Implemented and verified

**Problem and evidence** — TASK.md asks BDMs to plan weekly beats. A planned stop is distinct from an unverified historical log.
**Choice and rationale** — backend/plans.py adds an independent SQLite table. Local-only storage would tie plans to one browser. A unique manager/outlet/day allows repeats on other dates. Scoped PATCH retains identity. DELETE removes a plan.
**Limit and check** — No cancellation audit or completion tracking. tests/test_plans.py verifies conflicts, dates, manager boundaries, restart and reimport. Demo selection provides no access control.

## Planned work

Guided attempts versus completed discussions, structured commitments, audited corrections and optional retailer evidence remain planned. See GOALS.md. No validation or delivery claim applies to them.

## Maintenance

Keep stable decision IDs. When a choice changes, mark the old record superseded and link its replacement. Include status, problem, source evidence, alternatives considered, choice and rationale, trade-offs, code references and actual validation or pending checks. Update this record in the same milestone checkpoint.

### D11 · Field navigation and identity · Implemented for demo

**Problem and evidence** — Twelve BDMs need quick access to their own plan. TASK.md prioritises field use and short interactions.
**Choice and rationale** — src/main.tsx uses a real BDM picker, local identity, hash routes, three navigation links and a per-manager tab date. React state and src/api.ts suffice without a global state package. Omit Actions until real tasks exist. The calendar uses India time and Monday to Sunday weeks.
**Limit and check** — Switching is unrestricted. No authentication or offline editing. tests/browser.mjs exercised Chennai, refresh and Madurai in Edge at 390 and 1440 pixels. These are viewport tests, not field trials.

### D12 · Show reasons and missing evidence · Implemented

**Problem and evidence** — BDM004 and BDM012 have no High outlets. OA0159 has no July bill, Inactive status and two months without observed positive billing.
**Choice and rationale** — Show ranked stops across bands, with prompts and warnings ahead of numerical components. Use Recharts bars with monthly text values instead of connecting absent observations. Preserve the ability to browse other territories and show eligibility advice rather than enforcing an unconfirmed policy.
**Limit and check** — The score does not know live account changes. Code lives in src/main.tsx under Recommendations, Outlet and Detail. The OA0159 browser trace showed missing June and July, the original status and unverified history. See PROGRESS.md for repeat checks.

## Five-minute walkthrough

1. **0–1 minute** — Open the OA0159 row in data/raw/outlets.csv. Point out the Inactive master label. Explain unique codes and why status stays intact.
2. **1–2 minutes** — Choose Sundar R, Chennai. Separate today's plan from July 2026 billing. Search OA0159 and expand the priority reasons.
3. **2–3 minutes** — Show May's last positive billing, missing June and July, the eligibility warning and the historical closure. Explain why reactivation suppresses decline points. No conversation is verified.
4. **3–4 minutes** — In a demo database, schedule a tentative stop, move it, refresh and reopen it. Explain the unique manager/outlet/day key and distinguish planned from completed.
5. **4–5 minutes** — Explain why GPS alone cannot identify 40 co-located outlets. Show the regression checks and discuss one deliberately deferred feature, such as route optimisation. It would require better location evidence and field validation.
### D13 · Separate visits from plans · M4 backend implemented. TASK.md needs trustworthy outcomes and the old log contains 474 closures. Instead of editing the old log or treating a schedule as attendance, backend/work.py saves an independent draft, actual timestamps and attempted or completed results. Separate visits allow returns after an attempt. One draft per BDM and outlet limits simultaneous edits. tests/test_work.py exercised restart, invalid submissions and linked plan rollback.
