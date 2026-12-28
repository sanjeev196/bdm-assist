# Outlet intelligence

These are provisional assumptions for a demo. Change Rules in backend/intelligence.py to tune thresholds and positive weights. Use the default snapshot for all endpoints. Derived signals never change source history.

## Evidence

Build a calendar from the first through last billing month across the entire database. February to July 2026 is the current window. Each month retains recorded units and value or two nulls for missing evidence. Positive means Value > 0. Explicit zero means recorded Value = 0. Sum units and values independently. Divide total value by calendar months for the average. Missing contributes zero only to aggregate observed activity and counts toward gaps. This can overstate a decline if the feed is incomplete.

Compare the final two calendar months. Return signed value change (current minus previous) only for two recorded observations. Divide by previous and multiply by 100 for percent only with a positive base. Positive to zero gives −100%. Zero to positive gives new or resumed, two zeros give no activity, and either missing gives missing observation. No debt, inventory, profit or payment conclusion follows.

Compare the latest three-month average to the preceding three-month average. Return the difference and 100 times difference divided by prior average. Require complete calendar windows and a positive denominator for percent. Trend scoring additionally requires two positive months across the period. Count trailing months since last positive, or the entire period if never positive. Preserve the positive count and last positive month separately.

Visit age counts calendar days from the last dated visit to the latest visit in the whole log (July 31). Sort by date and time descending then ID ascending. Show the three most recent nonblank original remarks, count exact closure and owner absence phrases, missing durations and remarks, purposes including unknown and BDM mismatches against known inferred ownership. No dated evidence gives null age. Every record remains legacy_unverified. Remarks establish neither a conversation nor a commitment. Repeated closure or owner absence (two of either) suggests checking availability. Quote the latest margin mention. Suggest category-specific demand questions, never a category score. Show up to five prompts with eligibility first.

## Primary segment in precedence order

Keep every applicable signal. Use positive latest billing for current purchasing.

| Segment | Rule | Count |
|---|---|---:|
| No observed billing | No positives, including zero-only histories | 328 |
| Reactivation opportunity | Previous positive and gap of at least two months | 200 |
| At risk | Eligible trend at or below −30% | 71 |
| High-value active | Current and territory percentile at least 75 | 94 |
| Growing | Current and eligible trend at least +30% | 52 |
| Stable active | Remaining current buyers, including insufficient trend evidence with warning | 70 |
| Review history | Other previous buyers with a short gap | 5 |

The seventh fallback avoids claiming a current purchase after a single missing or zero month. Keep master status separate. Flag Active with no positive history and Dormant, Hold or Inactive with current purchases. Hold and Inactive always require an eligibility check regardless of priority.

## Priority

Use full inferred territories before list filters. Component scores range from 0 to 100.

- Value (30%) uses 100 × (number below + half tied count) / positive outlet count within the territory, comparing total value. Zero totals or unknown assignments get zero. Midranks limit outlier influence.
- Decline (25%) uses negative trend percentage clamped to 0–100, including mild declines. Insufficient evidence or reactivation gives zero.
- Reactivation (25%) gives 100 only for the reactivation signal. It replaces decline points to avoid double counting.
- Attention (20%) uses 100 × visit age / 30 capped at 100. Missing dated history gives zero with a warning, since the gap is unknown.

Divide the weighted sum by the sum of weights and round to two decimals. High starts at 50, Medium at 25, otherwise Low. Sort descending then ascending outlet code. Scores compare relative opportunity within territories. They confer no permission to sell. Future confirmed due actions could take precedence before score ordering. No such evidence exists here.

## Manual checks

Values in thousands of source units, dash means absent. Independent SQL counts checked the positive peer population, ties and dates. Components below are value, decline, reactivation and attention. Use unrounded inputs.

| Outlet | Feb through Jul | Rank fraction | Days | Components | Score | Evidence |
|---|---|---|---:|---|---:|---|
| OA0001 | 62 62 – – – – | 8.5/33 | 3 | 25.76 / 0 / 100 / 10 | 34.73 | Four-month gap |
| OA0002 | – – – – – – | zero | 8 | 0 / 0 / 0 / 26.67 | 5.33 | Active with no rows |
| OA0006 | 1161 682 1428 1161 372 – | 31.5/40 | 8 | 78.75 / 53.13 / 0 / 26.67 | 42.24 | At risk, missing GPS |
| OA0007 | 68 – – – – – | 4/35 | 1 | 11.43 / 0 / 100 / 3.33 | 29.10 | Shared GPS, two tied |
| OA0011 | 4700 2054 4556 2064 558 5358 | 48.5/53 | 15 | 91.51 / 29.44 / 0 / 50 | 44.81 | High-value active, Inactive master |
| OA0023 | – 62 – – – – | 1/49 | 20 | 2.04 / 0 / 100 / 66.67 | 38.95 | Two shop closed remarks |
| OA0024 | 1027 395 1027 1548 682 632 | 27.5/42 | 6 | 65.48 / 0 / 0 / 20 | 23.64 | Inactive with July billing |

For OA0006 the three-month totals fall from 3,271 to 1,533. The ratio gives a 53.13% observed decline even though July has no row and the monthly change is unknown. Value adds 23.625 points, decline about 13.283 and attention about 5.333. OA0001 instead earns 25 reactivation points, zero decline points, 7.727 value points and two attention points.

## Milestone 3 calibration

Decline and reactivation are mutually exclusive for points. The upper bound is 30 + 25 + 20 = 75. Finite positive midranks fall below 100, so 75 is a limiting ceiling. Actual maximum 64.21. Keep the thresholds for now and rank across all bands since High alone misses two territories entirely.

| BDM | High | Medium | Low | Min | Max |
|---|---:|---:|---:|---:|---:|
|001|1|32|28|0.67|51.62|
|002|2|32|33|0.67|54.87|
|003|5|43|33|1.33|53.37|
|004|0|31|24|0.67|43.90|
|005|7|40|33|0.67|57.42|
|006|2|28|21|0.67|57.09|
|007|2|30|32|0.67|64.21|
|008|6|38|41|0|59.39|
|009|2|29|42|0.67|60|
|010|4|31|31|0|55.43|
|011|4|35|31|0.67|55.36|
|012|0|28|39|1.33|47.71|

All five Review history outlets had previous purchases and one month without observed positive billing. July recorded zero for OA0148 (trend −16.02%), OA0448 (−5.32%) and OA0658 (−15.69%). July is missing for OA0540 (+12.06%) and OA0672 (+108.06%). None meets the decline or two-month gap rule. Even strong aggregate growth requires current buying for Growing.
Planning uses Asia/Kolkata dates and Monday through Sunday weeks. A plan remains planned until moved or removed. Suppress already scheduled same-day stops from the three suggested cards without changing underlying scores. Allow other dates and explicit cross-territory discovery. Any recorded closure or owner absence prompts an availability reminder.

## Milestone 4 field rules

The old planned-only behaviour is superseded. A plan may start, be cancelled before starting or end in an attempt or completed discussion. Return dates are new plans. A cancelled slot may be reused. Recorded timestamps use UTC and the working date uses India time. A plan date can differ from actual attendance. No visit is independently verified.

See backend/work.py for provisional templates. General Trade covers billing, demand and stock, and blockers. Mobile Specialist covers model demand, availability and competition. Premium Reseller covers billing, availability and display experience. Multi-Yard provisionally covers performance, stock needs and operational blockers. All add support/payment and the next order/actions. Unknown categories use General Trade. Purpose prioritises relevant questions. No topic must be claimed. Untouched topics remain not discussed. A discussion needs a result and purpose-specific evidence. A complaint needs details and a resolution state. Reported orders are distinct from intentions. Reported receipts do not establish a balance.

A visit can create one action with category, description, responsible party and date. The BDM owns follow-through even when the retailer or distributor is responsible. An attempt can create only an internal reminder. Agreement is a BDM report. The visit snapshot retains the original agreement even when a task moves. An open action before today is overdue. No action changes historical scores. No public DTO or messaging is provided.

## M4 briefing audit
The profile now supersedes earlier copy about automatic category suggestions. Full three-month comparison headlines require all six values. Distinguish zero records, unknown months and an absence of recorded purchases. Ranking still uses its documented missing-month assumption. The latest nonblank imported note is unverified. Current actions and recorded issues can supersede it in the briefing without altering historical rank.

## Priority sentence
Show the strongest weighted drivers and explain a weak contribution when useful. A purchase rank below the midpoint can be described as modest. A timing component below half its maximum can describe a visit near the end of the imported period. A measured dip below the trend threshold contributing less than one third of the leading value contribution can be called small when it ranks below second. These are wording rules only. Missing evidence and explicit zeros are distinguished. Totals and bands use unrounded inputs before the final two-decimal rounding.
