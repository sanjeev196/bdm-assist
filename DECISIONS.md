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

Audited corrections and optional retailer evidence remain planned. M4 supersedes D10 deletion with cancellation, and D11 now includes Actions. See GOALS.md. No validation or delivery claim applies to them.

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

## Milestone 4

### D13 · Separate visits, drafts and plans · Implemented

TASK.md asks what happened at the counter. The 474 closure remarks illustrate why a schedule cannot prove a discussion. Instead of modifying imported logs or counting scheduled visits, backend/work.py stores start, saved draft, actual finish and separate outcome. The linked plan changes in the same transaction. Return visits keep the attempt intact. One active draft per BDM/outlet prevents duplicate starts. Explicit Save draft limits writes but unsaved edits can be lost. tests/test_work.py verified restart, duplicate rejection and rollback. Edge exercised return scheduling and recovery.

### D14 · Guided discussions · Implemented, provisional

TASK.md caps topics at five. A mandatory universal questionnaire risks encouraging false positives. backend/work.py snapshots five category-specific topics with the visit. src/work.tsx prioritises questions by purpose and records topic state, issue type, context and outcome separately. An issue does not imply a promise. Multi-Yard remains undefined. The tests rejected invalid topics and checked complaints, payment and order entries. Browser tests recorded a stock issue and bypassed the checklist for a closure.

### D15 · Internal and shared data · Implemented storage only

The 2,262 blank historical remarks cannot be reconstructed. Future confirmation also makes a single unrestricted note unsafe. Store private notes and assessment in separate columns, with labelled shareable results and explicit agreement for the next step. No retailer route exists. The internal API still returns confidential information and needs authentication before deployment. tests/test_work.py checked the private fields were absent from the structured record. A future public response must independently allowlist fields.

### D16 · Follow-through · Implemented

The 471 historical order-intention remarks lack structured agreement. Instead of generating overdue tasks from them or changing historical scores, save one explicit action per visit and preserve dated changes. backend/work.py and src/work.tsx show due work on Home and retain resolved items on the profile. This limits multi-party workflows. Tests covered rescheduling, overdue dates, cancellation, completion and original history. Edge linked a second discussion to an action.

### D17 · Field language and navigation · Implemented, human acceptance pending

The developer found “territory percentile” and “trailing gap” difficult to understand and asked what beat meant. Keeping raw scoring in front or hiding all reasoning would hurt either clarity or transparency. src/main.tsx now leads with dated purchases, suggested questions and visible warnings. My Visits and Plan visit replace beat labels. Optional sections reveal weighted points, older records and administrative details. Extra taps trade detail for scanning speed. tests/browser.mjs checked OA0159 at 390 and 1440 pixels including ₹18.47 lakh, 88.8%, 51.62 points, missing versus zero and four tabs. These checks do not prove field acceptance.

## Five-minute walkthrough

Use an isolated demo database. Label all new activity simulated.

1. **0–1 minute** — Show OA0159 in outlets.csv. Explain the need to choose productive visits despite incomplete logs and 40 outlets sharing locations.
2. **1–2 minutes** — Select Sundar R and search OA0159. Show the Inactive warning, ₹18.47 lakh across four months and missing June and July. Discuss the decline without assuming why orders stopped. Expand the score to explain why the pause replaces decline points.
3. **2–3 minutes** — Plan a visit, open My Visits and review previous records. Simulate a stock discussion with a representative, identify an issue, save and resume the draft. Leave irrelevant topics untouched.
4. **3–4 minutes** — Agree a delivery check and date, finish, open Actions and reference that action in a follow-up. Resolve it and show the preserved history.
5. **4–5 minutes** — Record another planned outlet as closed and schedule a return. Contrast the Home counts. Explain SQLite transactions, the five-topic cap and why GPS alone cannot prove presence. Retailer confirmation is deferred pending privacy and independent delivery design.

## D18 · Review priority and visit preparation · Implemented in M4 audit

The original OA0673 profile asserted a 100% fall and suggested that ordering had paused. It showed four prompts. The purchase-gap label supplied the pause question, the trend label supplied a generic demand/pricing/stock question, and Premium Reseller supplied a model-demand question also shown for OA0036 and OA0816. A fourth prompt found margin text anywhere in history without a date. Other old rules supplied general performance prompts for high-value customers, account warnings from status and availability reminders from repeated absences.

In backend/intelligence.py and src/main.tsx, retain ranking inputs but suppress incomplete three-month comparisons in the briefing. Keep explicit zero visible. Use the latest dated nonblank imported note with its date and unverified source. In src/work.tsx an open action takes precedence, then an issue flagged in the latest discussion without a tracked action, then imported context. Keep the margin question conditional. Other notes can stand verbatim. Leave the topic to the BDM when evidence runs out. This is a conservative heuristic, not a comprehensive unresolved-issue register. The discussion checklist remains separate. More category scripts would repeat the old problem. Generated prose would introduce model dependencies, privacy review and risk of invented causes.

OA0673 had 124,000, 136,000 and 204,000 recorded February through April, then three missing records. Its June 25 margin note does not establish why. The last imported visit is 36 days before July 31, enough for all 20 timing points. The purchase gap earns 25 and suppresses decline. Midrank among 38 positive Madurai outlets adds 9.87. High begins at 50. The 75-point bound is theoretical. Of 35 High, 23 got the bonus with missing July and 22 got full attention points, including 15 with both. Subtracting attention alone takes every High below 50. OA0036 had a fully recorded 33.8% fall but scored 27.66 with a July 27 visit. OA0816 fell 51.6% and scored 57.42. Historical attention can dominate review order. No business outcome evidence justifies replacing thresholds yet. Decide whether to discount missing evidence or surface a separate records-to-check queue.

## D19 · Draft entry · Implemented in M4 audit

The old profile jumped past preparation on draft reload. Keep the primary action by the name and let Resume visit focus the workspace. Starting a new visit still focuses the form immediately. This costs one explicit keypress to resume after review and leaves private draft content out of the briefing. Tests use isolated imports at 390 and 1440 widths. Human evaluation of scan speed is pending.
Validation for D18 and D19 passed on both Edge widths including the exact margin note, original score, active draft keyboard focus, missing and explicit zero cases, and a current action taking precedence. See PROGRESS.md.

## D20 · Explain the priority label · M4 refinement

The developer found that a billing summary still left the assigned band unexplained. In Tirupur, Ram Infotech (OA0307) is Low at 24.88 even with purchases every month. Relative purchase value contributes 17.31, the slight decline contributes 0.91 and visit timing contributes 6.67. The sum before rounding falls just below Medium at 25. Meenakshi Mobile (OA0521) is Medium at 43.90 despite a lower purchase contribution of 4.23. Four missing months earn 25 for the billing gap and the 22-day visit interval adds 14.67. Karpagam Cellpoint (OA0673) reaches High at 54.87 with 25 for the gap, 20 for the 36-day interval and 9.87 for value. Missing rows leave actual orders unknown. Keep the policy question in D18 open.

A label-only template would give identical advice to customers with different histories. Duplicating scoring in React could drift. Instead backend/intelligence.py explain_priority uses weighted contributions from recommend, with raw component strength and evidence for wording. src/main.tsx places its single sentence immediately under the label. Scoring arithmetic and thresholds remain unchanged. This concise summary omits secondary factors. View priority calculation retains details. Tests cover the named examples, missing evidence and rendered profiles. Human acceptance pending.

## D21 · Auditable field corrections · M5 correction slice implemented

The assignment describes a field-maintained outlet master. The supplied data includes 89 unusable outlet phones and 108 missing coordinate pairs. Editing the imported master would break repeat imports. Separate current and audit tables would require synchronizing two copies. Instead backend/corrections.py appends one event per changed field under BEGIN IMMEDIATE. The previous value comes from the effective state inside the transaction. Newest applied event wins, including null. Contact and shared-location warnings use effective values. The raw CSV and historical scores stay intact.

GET and POST /api/bdms/{bdm}/outlets/{code}/corrections enforce inferred assignment. The profile is readable internally across territories. Use src/corrections.tsx for a short prefilled edit or a separate reasoned proposal. Status, category and credit remain pending indefinitely until an authorized process exists. Manual coordinates describe the outlet only. No device location or verification is collected. The demo BDM selector cannot authenticate a person. Concurrent writes serialize, but a later edit can supersede a stale same-field edit. Full audit replay suits demo volume.

tests/test_corrections.py verified invalid and unauthorized edits, forced transaction failure, clearing, shared coordinates, restart, reimport, unchanged source rows and score, and pending official requests. tests/corrections.mjs checked keyboard focus, errors, persistence and history on two Edge widths. No physical device acceptance inferred.

## D22 · Intersect submission startup · implemented
Freeze feature development at the corrections slice. TASK.md prioritizes a one-command review. Python 3.13 and Node 24 are prerequisites. run.py creates the local environment, installs requirements, runs npm ci and the production build, imports tracked source data into data/review.sqlite3 and launches backend.review. Static files mount after API routes on loopback 8765. This keeps review writes separate and avoids a second server. Installation needs internet access and port 8765 must be free. Docker remains deferred.
