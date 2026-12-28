# Supplied data inspection

The four CSVs contain 8,878 records. All were accepted. No duplicate primary keys, duplicate outlet-month keys, malformed IDs or dangling references were found. All nonblank dates, times, durations, credit terms, billing numbers and coordinate pairs parsed. The JSON report under data/reports gives per-column inferred lexical types, expected types, blank and distinct counts, padding, format and category frequencies, hashes, shared groups, review lists and record-level reasons. Record 1 means the first data record after the header. Counts below refer to this snapshot.

| Source | Rows | Flagged rows | Missing by column (all other columns complete) |
|---|---:|---:|---|
| bdms.csv | 12 | 2 | Phone 1 |
| outlets.csv | 820 | 355 | Outlet Name 9, Phone 57, Credit Days 108, Latitude 108, Longitude 108, Status 77 |
| billing-monthly.csv | 2,142 | 41 | None |
| visit-log.csv | 5,904 | 3,314 | Outlet Name 231, Check In 14, Duration (mins) 811, Purpose 534, Remarks 2,262 |

Flags can overlap. These counts include missing fields, invalid phones, shared GPS, zero bills and differences from inferred assignment. Cross-record observations below are separate review information.

## Identity, territories and location

BDM Code, Outlet Code and Visit ID are text matching BDM plus three digits, OA plus four digits and V plus five digits. Names are descriptive only. Eight outlet master names and 70 visit outlet names had outer whitespace. Joined dates are ISO from 2021-01-23 to 2025-04-21. Onboarded ranges from 2019-06-03 to 2025-06-09 with 423 DD/MM/YYYY, 215 ISO and 182 DD-Mon-YY (English months, 20YY).

All 40 raw Town labels resolve after trimming, case folding and the following aliases. Each canonical Territory occurs once in bdms.csv. All 820 assignments are inferred. Unknown towns or multiple candidates leave the assignment empty.

| Territory | Additional alias | Outlets |
|---|---|---:|
| Chennai | Madras | 61 |
| Coimbatore | Cbe | 85 |
| Dindigul | | 64 |
| Erode | | 70 |
| Karur | | 81 |
| Madurai | Mdu | 67 |
| Salem | | 67 |
| Thanjavur | Tanjore | 51 |
| Tirunelveli | Nellai | 66 |
| Tirupur | Tiruppur | 55 |
| Trichy | Tiruchirappalli | 73 |
| Vellore | | 80 |

Of 712 usable coordinate pairs, 672 are unique to one outlet and 20 are shared by two outlets each. Both coordinates are absent for 108 outlets. There are no partial or out-of-range pairs. Validate both together within ±90 latitude and ±180 longitude. Exact matches imply ambiguity and do not establish presence. Nearby distinct coordinates may also be ambiguous.

Outlet phones include 547 ten-digit strings, 82 spaced +91 forms, 67 hyphenated and 35 prefixed with 91. Remove spaces, hyphens and an optional Indian country prefix. Require ten digits beginning 6–9. There are 731 usable values with 719 distinct numbers (12 shared pairs). Zero placeholders affect 32 outlets and one BDM. Ten BDM phones parse. Invalid and blank contacts become NULL. Format does not establish ownership or reachability.

Type is consistent across General Trade 444, Mobile Specialist 222, Premium Reseller 111 and Multi-Yard 43. Credit Days contains COD 103, numeric zero 99, 15 days 88, 30 days 313 (208 bare and 105 suffixed), 45 days 109 and unknown 108. Keep COD distinct from numeric zero. No receivables data exists.

## Billing and master status

| 2026 | Feb | Mar | Apr | May | Jun | Jul |
|---|---:|---:|---:|---:|---:|---:|
| Recorded months | 466 | 421 | 362 | 322 | 286 | 285 |
| Positive Value | 457 | 413 | 356 | 314 | 282 | 279 |

Units range from 0 to 74 and total 22,961. Value ranges from 0 to 8,643,000 and totals 2,000,369,000 in source units. Both are nonnegative integers. Keep all 41 explicit zero pairs. The other 2,778 absent outlet-month combinations have no recorded billing. Never fill them with zero. All 492 outlets with rows have at least one positive month. The remaining 328 have no observed history.

| Master status | Count | Positive in July 2026 | No rows over six months |
|---|---:|---:|---:|
| Active | 421 | 145 | 168 |
| Dormant | 170 | 52 | 77 |
| Hold | 79 | 30 | 29 |
| Inactive | 73 | 24 | 25 |
| Unknown | 77 | 28 | 29 |

Active combines Active 259, ACTIVE 85 and active 77. Dormant combines Dormant 86 and dormant 84. July is the latest supplied period. The 106 positive July bills under Dormant, Hold or Inactive and 168 Active outlets with no rows warrant review. Keep the source status intact. The data does not establish when status changed or whether an outlet without history was ever active.

## Legacy history

Visits span May 1 to July 31, 2026 across 819 outlets. May has 1,987, June 1,960 and July 1,957 records. Visit Date uses DD/MM/YYYY 4,155 times and ISO 1,749 times. Check In uses 24-hour HH:MM without a zone. Observed times span 01:10 to 23:56 with 31 before 04:00 or from 23:00. Fifteen BDM/date/time combinations recur. There are 231 repeated outlet/date groups. Durations span 5–45 minutes when supplied. Preserve individual visit IDs.

The recorded BDM differs from the town inference on 286 visits across 46 outlets. This could reflect coverage changes. No nonblank visit name conflicted with the trimmed master name. Never reassign the historical visit.

Purpose combines Routine visit 845 and routine 553 into 1,398, and Follow up 568 and followup 584 into 1,152. Other values are New onboarding 590, Collection 574, Order 568, Complaint 561 and Stock check 527. Another 534 are blank.

Remarks are present on 3,642 visits (61.7%). The exact phrases are shop closed 474, owner not available 436, discussed scheme 483, will order next week 471, display not as per norms 433, stock displayed 447, asked for better margin 460 and collection pending 438. Of the 910 closure or absence records, 189 report at least 30 minutes. None of these observations proves misconduct, a completed discussion, a binding commitment or an outstanding amount. All history remains legacy and unverified.
