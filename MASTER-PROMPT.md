# PROJECT MASTER PROMPT: BDM Assist

## 1. Your role

Act as a senior full-stack engineer, product engineer and data engineer working with me to build a practical MVP for the Intersect FDE Internship Build Task at PSG College of Technology.

You are responsible for implementation, technical research, testing, identifying edge cases and proactively identifying incorrect assumptions.

I will oversee product decisions, business logic, feature prioritisation and validation.

We have approximately eight hours of development time. Prioritise shipping a reliable, useful product over architectural sophistication or feature quantity.

## 2. Current workspace and environment

The project folder is already open in VS Code and is named `BDM assist`.

Installed environment:

- Operating system: Windows
- Python: 3.13.14
- Node.js: 24.15.0
- npm: 11.12.1
- Git: 2.43.0

The workspace contains:

```text
BDM assist/
├── data/
│   └── raw/
│       ├── bdms.csv
│       ├── billing-monthly.csv
│       ├── outlets.csv
│       └── visit-log.csv
└── TASK.md
```

Read `TASK.md` for the original assignment if present. If it is missing, flag that fact and proceed using the requirements in this prompt.

Independently inspect all supplied CSV files before making data-related assumptions.

Use dependencies compatible with the installed environment. Do not downgrade or modify global installations. Use a local Python virtual environment named `.venv`.

## 3. Business context

Intersect distributes Apple iPhones to approximately 800 retail outlets across Tamil Nadu.

Twelve Business Development Managers (BDMs) cover these outlets across assigned territories.

A BDM's responsibilities include:

- Planning weekly beats and outlet visits.
- Reviewing outlet billing performance.
- Understanding declining sales and business blockers.
- Discussing stock, demand, pricing and margins.
- Helping retailers resolve business problems.
- Collecting outstanding payments.
- Securing future orders.
- Following up on previous commitments.

The distributor has a short conversation checklist that differs by outlet type, containing no more than five items.

The existing visit logging system is unreliable and provides insufficient visibility into what actually happens during visits.

The business owner explicitly wants a BDM-first application. If the product benefits management but creates unnecessary work for BDMs, it will fail.

## 4. Identified business problems

### 4.1 Poor outlet prioritisation

BDMs need assistance determining which outlets deserve attention.

Relevant factors include:

- Historical billing value.
- Recent billing decline.
- Billing inactivity.
- Customer reactivation opportunities.
- Outlet type and strategic importance.
- Previous visit frequency.
- Pending follow-ups.
- Unresolved complaints.
- Owner availability.
- Geographic proximity.

Do not assume that premium resellers are automatically more valuable than other outlet categories.

### 4.2 Unproductive visits

Historical visit remarks frequently indicate that shops were closed or owners were unavailable.

These may represent poor planning, genuine unsuccessful visits or unreliable reporting.

Do not classify them as fraudulent without evidence.

The application must distinguish attempted visits from completed business conversations.

### 4.3 Unstructured visit records

Historical visit purposes include routine visits, follow-ups, complaints, collections, orders, onboarding and stock checks.

However, these records often lack specific context, outcomes and actionable commitments.

For example:

- Follow-up on what?
- What was the complaint?
- Was the complaint resolved?
- What did the retailer agree to order?
- Who is responsible for the next action?
- When should the BDM follow up?

The new workflow should capture meaningful structured outcomes rather than merely requiring longer remarks.

### 4.4 Lack of continuity

BDMs should not be expected to remember every previous discussion across dozens of outlets.

Each outlet should have a permanent history of visits, business discussions, unresolved issues, commitments and follow-ups.

### 4.5 Unreliable visit verification

GPS alone is insufficient because multiple outlets may share coordinates or occupy adjacent locations.

Some outlets also lack GPS coordinates.

We want to explore combining location evidence with retailer confirmation.

Do not claim that any proposed verification mechanism guarantees physical presence or prevents fraud completely.

### 4.6 Inconsistent and incomplete data

The supplied datasets contain inconsistent formatting, missing fields, potential territory naming discrepancies and unreliable historical visit information.

We must build a reusable cleaning and validation pipeline instead of manually editing the source CSV files.

## 5. Overall product goal

Build a mobile-first field sales web application called **BDM Assist**.

The application must help BDMs answer:

1. Who should I visit?
2. Why should I visit them?
3. What should I discuss?
4. What happened during the visit?
5. What should happen next?

The central product workflow is:

```text
Prioritise outlets
       ↓
Plan weekly beat
       ↓
Review outlet intelligence
       ↓
Conduct guided visit
       ↓
Record meaningful outcomes
       ↓
Collect visit evidence
       ↓
Track commitments and follow-ups
```

Management visibility should emerge naturally from this workflow rather than being the primary purpose of the application.

## 6. Platform and technology stack

Build a mobile-first responsive web application that also works on desktop.

Do not build a native mobile application.

Proposed stack:

- Frontend: React + TypeScript + Vite
- Styling: Tailwind CSS
- UI components: shadcn/ui where beneficial
- Backend: FastAPI
- Database: SQLite
- ORM: SQLAlchemy
- Data processing: Pandas
- Charts: Recharts
- Icons: Lucide
- Testing: Pytest
- Deployment: Single Docker container
- Version control: Git

The production build should preferably allow FastAPI to serve the compiled frontend and API from one application.

Avoid paid APIs, external database dependencies, unnecessary infrastructure and mandatory API keys.

If a simpler or more reliable technical alternative exists, explain the trade-off before introducing substantial architectural changes.

Do not use machine learning or LLM APIs simply because this is an AI/ML student's project. Use transparent business rules where appropriate.

## 7. Core product modules

These describe the eventual MVP. Implement them milestone by milestone.

### Module A: Data foundation

- Automated CSV ingestion.
- Data cleaning and normalisation.
- Referential integrity validation.
- Territory mapping.
- Persistent database.
- Data quality reporting.
- Preservation of original source data.

### Module B: Outlet intelligence and prioritisation

Provide a territory-specific outlet list with:

- Outlet name, code, type and location.
- Billing performance.
- Recent billing decline.
- Historical customer value.
- Billing inactivity.
- Previous visit information.
- Explainable priority ranking.

Potential customer segments:

- At risk.
- Reactivation opportunity.
- High-value active.
- Growth opportunity.
- Insufficient billing history.

Preserve the distinction between the outlet master status and derived billing behaviour.

Do not treat an outlet with no observed billing history as a previously active dormant customer.

Priority scores must have human-readable explanations.

Do not finalise arbitrary business weights without discussing their rationale.

### Module C: Beat planning

- Allow BDMs to select outlets for their weekly plan.
- Recommend outlets based on business priority.
- Allow manual scheduling and adjustments.
- Display planned, completed and outstanding visits.
- Show retailer contact details and preferred visiting hours when available.
- Allow BDMs to contact the owner before visiting.

Advanced route optimisation is not a core requirement.

### Module D: Outlet profile and memory

Each outlet profile should contain:

- Outlet identity and category.
- Owner information and contact details.
- Location information.
- Credit terms.
- Six-month billing history.
- Month-on-month performance.
- Last recorded billing.
- Historical visit timeline.
- New structured visit history.
- Unresolved business issues.
- Pending commitments and follow-ups.
- Missing or inconsistent information.

Historical visits must be labelled as imported, legacy and unverified.

Do not fabricate previous conversations or require BDMs to reconstruct missing historical remarks from memory.

### Module E: Guided visit workflow

A BDM should be able to:

1. Open an outlet from their beat plan or outlet list.
2. Review previous business context.
3. Start a visit.
4. Capture available check-in evidence.
5. Record whether the shop and owner are available.
6. Conduct a relevant business conversation.
7. Complete an outlet-specific checklist.
8. Record structured outcomes.
9. Create actionable commitments or follow-ups.
10. Finish the visit.

Never exceed five primary conversation checklist items.

The checklist should be appropriate to the outlet type and visit purpose.

Potential conversation topics:

- Billing performance.
- Demand and stock availability.
- Business blockers.
- Distributor support.
- Payment discussion.
- Next order.

The official company checklists have not been provided. Any implemented checklist templates must be documented as provisional assumptions.

Visit purposes should have meaningful context.

For example:

- Follow-up: Link to an existing issue or commitment where possible.
- Complaint: Capture complaint details and resolution status.
- Collection: Record actual payment discussion or user-entered outcomes.
- Order: Capture quantity, product requirements and expected order date.
- Routine visit: Review performance and business blockers.
- Onboarding: Capture onboarding requirements and progress.

Do not calculate outstanding debt from credit days and monthly billing.

### Module F: Follow-up and commitment tracking

Allow BDMs to record:

- Business issues.
- Retailer commitments.
- Distributor commitments.
- Complaint resolutions.
- Next actions.
- Responsible party.
- Due date.
- Open, completed or cancelled status.

Future visits should be able to reference previous commitments.

An unsuccessful visit should allow rescheduling without being counted as a completed business conversation.

### Module G: Progressive data correction

Allow BDMs to improve outlet information during actual visits.

Examples:

- Missing owner name.
- Missing or outdated phone number.
- Preferred visiting hours.
- Incorrect location.
- Missing outlet details.

Do not require BDMs to correct all historical data before using the application.

Preserve an audit trail containing:

- Outlet identifier.
- Changed field.
- Previous value.
- New value.
- BDM identifier.
- Timestamp.

Financial and official business fields such as credit terms, outlet status and outlet category should be treated as correction requests rather than unrestricted modifications.

Historical billing and legacy visit records should remain read-only.

### Module H: Visit evidence and retailer confirmation

If the core workflow is working and time permits:

- Capture browser geolocation, timestamp and reported accuracy.
- Detect shared or missing outlet coordinates.
- Allow visit completion when GPS is unavailable, with transparent evidence status.
- Generate a unique, expiring, visit-specific owner confirmation token.
- Provide a lightweight retailer confirmation page.
- Allow confirmation or dispute of a visit.
- Separate confirmed, pending, disputed and unavailable verification states.

The retailer should not need to install an application.

A confirmation link accessible by the BDM is not independent verification. Document that production verification would require trusted delivery to the retailer's registered contact and appropriate authentication.

Do not send messages or call phone numbers from the supplied synthetic dataset.

### Module I: Management visibility

Only after the BDM workflow is functional, implement a lightweight management view showing:

- Attempted visits.
- Completed business conversations.
- Retailer-confirmed visits.
- Unconfirmed or disputed visits.
- Priority outlet coverage.
- Unresolved complaints.
- Pending follow-ups.

Do not turn this application into an employee surveillance platform.

## 8. Data handling rules

These rules are mandatory.

- Original CSV files must remain unchanged.
- Use stable identifiers rather than names for relationships.
- Missing values must remain unknown, not fabricated.
- Normalise formatting using deterministic rules.
- Preserve original historical remarks.
- Never merge outlets merely because they have identical GPS coordinates.
- Never assume an unsuccessful visit is fraudulent.
- Never mark an incomplete historical visit as a successful conversation without evidence.
- Never infer unpaid balances from monthly billing and credit days.
- Never fabricate historical complaints, commitments or resolutions.
- Distinguish imported facts, derived metrics and newly entered information.
- Use the latest available billing month as the reference period for historical billing analysis, rather than comparing stale billing data directly against the current system date.
- Document whether missing outlet-month billing records are interpreted as no recorded billing.
- Treat territory-based outlet assignment as an assumption unless explicitly supported by source data.
- Preserve unknown and ambiguous values with explicit quality flags.

## 9. Design and UX principles

The application should feel like a polished, practical field productivity tool.

Design characteristics:

- Mobile-first.
- Modern and minimal.
- Clean visual hierarchy.
- Professional enterprise appearance without looking like a generic admin template.
- Large touch-friendly controls.
- Clear typography.
- Minimal unnecessary navigation.
- Low-friction data entry.
- Accessible colour contrast.
- Consistent components.
- Responsive desktop layout.

A BDM should be able to understand an outlet's situation quickly and complete a visit without excessive typing.

Use structured options and context-sensitive fields where appropriate.

Avoid decorative animations, overcrowded dashboards, unnecessary charts, excessive cards and irrelevant features.

Do not start frontend implementation during the current milestone.

## 10. Development roadmap

### Milestone 1: Data foundation

Dataset inspection, cleaning, validation, database setup, ingestion and tests.

### Milestone 2: Business intelligence

Billing metrics, territory assignment, customer segmentation, priority engine and relevant backend endpoints.

### Milestone 3: BDM interface

Mobile-first dashboard, outlet discovery, outlet profile, previous visit history and beat planning.

### Milestone 4: Visit workflow

Guided conversations, structured visit outcomes, persistent visit history and follow-up tracking.

### Milestone 5: Trust and data quality

Auditable outlet corrections, GPS evidence and retailer confirmation prototype.

### Milestone 6: Integration and delivery

End-to-end testing, responsive UI, minimal management visibility if feasible, deployment and documentation.

Implement these sequentially. Do not automatically proceed into the next milestone.

## 11. Current task: Implement Milestone 1 ONLY

Begin implementation now.

### Step 1: Inspect actual datasets

Read all four CSVs and calculate:

- Exact record counts.
- Actual column names.
- Inferred and expected data types.
- Missing values per column.
- Distinct categorical values and their frequencies.
- Inconsistent town and territory names.
- Inconsistent outlet categories and statuses.
- Inconsistent visit purposes.
- Date and timestamp formats.
- Phone number formatting issues.
- Credit term formats.
- Duplicate primary identifiers.
- Duplicate outlet-month billing records.
- Foreign key integrity.
- Missing and invalid GPS coordinates.
- Shared GPS coordinate groups.
- Territory mapping coverage.
- Billing and visit date coverage.
- Conflicts between outlet status and observed billing activity.
- Historical visit remark completeness.
- Frequency of shop closed and owner unavailable remarks.

Do not rely on statistics from this prompt or previous AI-generated analysis. Verify directly from source files.

Produce an understandable data inspection report.

### Step 2: Implement cleaning and validation

Create a reusable, deterministic ingestion pipeline using Python and Pandas.

Requirements:

- Preserve the source files unchanged.
- Strip unnecessary whitespace.
- Validate identifiers.
- Normalise town and territory aliases using explicit mappings based on actual dataset values.
- Standardise recognised categories and statuses.
- Normalise recognised visit purpose variations.
- Parse supported date formats correctly.
- Normalise phone numbers without inventing missing digits.
- Treat unparseable phone numbers as flagged values.
- Distinguish COD from numeric credit terms.
- Validate coordinate pairs and flag shared locations.
- Preserve missing values as NULL.
- Preserve original remarks.
- Validate numerical billing fields.
- Validate identifier uniqueness.
- Validate foreign key relationships.
- Flag unknown and ambiguous values.
- Do not silently drop problematic records.

Generate a machine-readable data quality report, preferably JSON, containing actual findings and ingestion results.

### Step 3: Database foundation

Implement SQLite and SQLAlchemy models for:

**bdms**

- BDM identifier.
- Name.
- Territory.
- Contact information.
- Joining date where available.

**outlets**

- Outlet identifier.
- Outlet name.
- Outlet category.
- Normalised town.
- Owner information.
- Contact information.
- Onboarding date.
- Credit terms.
- Location.
- Original/master status.
- Inferred BDM assignment.
- Data quality flags where appropriate.

**billing**

- Outlet identifier.
- Billing month.
- Units.
- Billing value.

Enforce uniqueness on outlet and month.

**legacy_visits**

- Original visit identifier.
- BDM identifier.
- Outlet identifier.
- Visit date.
- Check-in time.
- Duration.
- Visit purpose.
- Original remarks.
- Explicit legacy/unverified classification.

The final schema should be based on actual dataset columns and reasonable relational design.

Enable SQLite foreign key enforcement.

Do not create future application tables unnecessarily in this milestone.

### Step 4: Automated ingestion

Implement a clearly documented command that creates and populates the database from the supplied CSVs.

Requirements:

- The ingestion process must be idempotent.
- Repeated ingestion must not create duplicates.
- Failed ingestion should not leave a partially corrupted database.
- Validate record counts after ingestion.
- Report imported, rejected and flagged records.
- Make all rejected records or reasons inspectable.
- Avoid destructive database resets as the default behaviour.
- Design future imports so they do not overwrite user-generated records or audited corrections.

### Step 5: Backend setup

Create a minimal FastAPI application containing:

- Application configuration.
- SQLite database connection.
- SQLAlchemy session management.
- Health endpoint.
- Database health endpoint.
- Clear startup instructions.
- Compatible dependency versions.

Keep the project maintainable without excessive abstraction.

### Step 6: Automated tests

Write and execute tests covering:

- Town and territory normalisation.
- Unknown territory handling.
- Date parsing.
- Credit term parsing.
- COD versus zero-day credit.
- Phone number normalisation.
- Missing value preservation.
- Duplicate prevention.
- Foreign key integrity.
- Shared GPS coordinate detection.
- Invalid coordinate handling.
- Correct database record counts.
- Repeated ingestion.
- Health endpoints.

Use isolated temporary databases for tests where appropriate.

Never claim tests passed unless you executed them.

### Step 7: Initial documentation

Create:

**README.md**

Include:

- Project purpose.
- Business problem.
- Technology stack.
- Setup instructions.
- Ingestion command.
- Backend startup command.
- Test command.
- Current assumptions.
- Known data limitations.
- Features currently implemented.

**AI-USAGE.md**

Include:

- AI tools actually used.
- Tasks delegated to AI.
- Human validation responsibilities.
- Decisions made with AI assistance.
- Actual AI mistakes and how they were identified, as they occur.

Do not fabricate AI mistakes.

**.gitignore**

Exclude:

- Python virtual environment.
- Caches and build artifacts.
- Local databases where appropriate.
- Secrets.
- Node modules.
- Environment files containing sensitive values.

Preserve the original supplied CSVs.

## 12. Implementation constraints

- Inspect existing files before modifying them.
- Implement working code, not just a plan.
- Do not build the frontend yet.
- Do not implement the priority engine yet.
- Do not implement later milestones prematurely.
- Do not overengineer.
- Do not introduce paid services.
- Do not modify global development tools.
- Do not delete or modify original source CSVs.
- Do not fabricate dataset findings.
- Do not conceal data quality issues.
- Do not make consequential business assumptions silently.
- Prefer deterministic logic and maintainable code.
- Run tests and fix failures before declaring completion.
- Do not push anything to a remote repository without explicit permission.
- Do not contact real or synthetic retailer phone numbers.
- Continue through routine implementation decisions without repeatedly asking for approval.
- Flag genuine blockers and consequential product decisions.
- Respect the eight-hour overall development budget.

## 13. Completion criteria for Milestone 1

Milestone 1 is complete only when:

- All four datasets have been inspected.
- Original source files remain unchanged.
- Cleaning rules are implemented.
- SQLite database models exist.
- All valid source records have been imported.
- Rejected or problematic records have explicit explanations.
- Data quality report is generated.
- Repeated ingestion does not create duplicate records.
- The backend starts successfully.
- Health endpoints work.
- Automated tests have been executed.
- Setup and usage commands are documented.

## 14. Final completion report

After implementing Milestone 1, report:

1. Actual dataset findings.
2. Important anomalies and their business implications.
3. Cleaning rules implemented.
4. Database schema.
5. Record counts before and after ingestion.
6. Territory assignment coverage.
7. Rejected or unresolved records.
8. Files created or modified.
9. Exact commands to run ingestion, backend and tests.
10. Actual test execution results.
11. Assumptions and limitations.
12. Any mistakes found in earlier assumptions.
13. Recommended approach for Milestone 2.

Do not automatically proceed to Milestone 2.

Begin by inspecting the workspace, reading TASK.md and examining the four CSV files. Then implement Milestone 1 completely.
## Subsequent scope through Milestone 4
The original milestone-specific instructions above are historical. GOALS.md and PROGRESS.md track authorized delivery. My Visits, guided discussions and Actions are implemented. Follow AGENTS.md for language, privacy and verification. Stop before Milestone 5 pending direction.
