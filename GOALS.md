# BDM Assist roadmap
Build a BDM-first tool for outlet prioritization, weekly beats, guided visits and follow-ups. TASK.md contains the original assignment. MASTER-PROMPT.md supplies the available implementation requirements.

| Milestone | Status | Acceptance |
|---|---|---|
| 1 Data foundation | Complete | Inspect all four CSVs, preserve originals, implement deterministic cleaning, transactional repeatable import, quality reports, SQLite constraints, working health endpoints, executed tests and documented commands |
| 2 Business intelligence | Complete | Territory-filtered outlets, latest-billing-month metrics, explainable segmentation and ranking via API |
| 3 BDM interface | Complete | Mobile outlet discovery, profiles, legacy visit history and weekly beat planning |
| 4 Visit workflow | Complete | Guided discussions, attempted vs completed visit outcomes, persistent commitments and follow-ups |
| 5 Trust and data quality | In progress | Audited corrections, GPS evidence with graceful fallback, retailer confirmation meeting the criteria below |
| 6 Integration and delivery | Local reviewer launch verified, wider deployment deferred | End-to-end verification, responsive UI, deployment and demo instructions. Add management visibility if feasible |

Milestone 1 verified through live health checks. Milestone 2 verified. Milestone 3 verified in Edge. Milestone 4 verified in Edge. Human acceptance pending. Feature development is frozen after the Milestone 5 corrections slice for Intersect review. Native apps, paid APIs and advanced routing are excluded. Prioritize a reliable BDM workflow ahead of management visibility.

## Milestone 5 retailer confirmation
- Target an under-30-second visit-specific page. Allow the retailer to confirm or dispute physical presence, acknowledge the visit purpose, select the topics actually discussed, and confirm or dispute each agreed commitment and follow-up date.
- Maintain independent physical visit and discussion verification states. Support pending, confirmed, disputed and unavailable states. Keep visit completion independent of confirmation. Missing confirmation carries no automatic fraud implication.
- Allowlist retailer-facing fields throughout the API and page. Exclude internal observations, priority scores, risk classifications, confidential assessments, management remarks and other outlets' information.
- Use a unique, expiring, visit-specific and single-use MVP token. Test expired and replayed submissions, confidentiality, and optional completion. Production needs independent delivery through a trusted retailer communication channel and appropriate authentication. Generating a link alone does not establish independent delivery.
Milestone 4 briefing audit verified. Gap weighting remains provisional. No milestone change.
M4 priority explanations checked across all 820 outlets at two widths. Human feedback pending.
M5 internal correction slice complete. Wait for direction before GPS or retailer confirmation.
