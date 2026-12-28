"""Inspect raw CSV records independently of database conversions."""
import csv
import hashlib
import io
import re
from collections import Counter

import pandas as pd

SCHEMA = {
    "bdms": ("bdms.csv", "BDM Code|Name|Territory|Phone|Joined",
             "BDMnnn text town mobile date"),
    "outlets": ("outlets.csv", "Outlet Code|Outlet Name|Type|Town|Owner Name|Phone|"
                "Onboarded|Credit Days|Latitude|Longitude|Status",
                "OAnnnn text category town text mobile date COD/days decimal decimal status"),
    "billing": ("billing-monthly.csv", "Outlet Code|Month|Units|Value",
                "OAnnnn YYYY-MM integer integer"),
    "legacy_visits": ("visit-log.csv", "Visit ID|BDM Code|BDM Name|Outlet Code|Outlet Name|"
                      "Visit Date|Check In|Duration (mins)|Purpose|Remarks",
                      "Vnnnnn BDMnnn text OAnnnn text date HH:MM integer purpose text"),
}
CATEGORIES = {"Territory", "Type", "Town", "Credit Days", "Status", "Month",
              "Duration (mins)", "Purpose", "Remarks", "BDM Code"}


def read(raw, table):
    filename, header, expected = SCHEMA[table]
    data = (raw / filename).read_bytes()
    reader = csv.reader(io.StringIO(data.decode("utf-8-sig"), newline=""), strict=True)
    names = header.split("|")
    if next(reader, None) != names:
        raise ValueError(f"{filename} unexpected header")
    rows = list(reader)
    if not rows or any(len(r) != len(names) for r in rows):
        raise ValueError(f"{filename} empty file or malformed record")
    frame = pd.DataFrame(rows, columns=names)
    profile = dict(file=filename, sha256=hashlib.sha256(data).hexdigest(),
                   source=len(rows), columns={}, frequencies={}, formats={})
    for col, kind in zip(names, expected.split(), strict=True):
        series = frame[col]
        clean = series.str.strip()
        present = clean[clean != ""]
        inferred = "text"
        if present.empty:
            inferred = "unknown"
        elif present.str.fullmatch(r"-?[0-9]+").all():
            inferred = "integer"
        elif present.str.fullmatch(r"-?[0-9]+(?:\.[0-9]+)?").all():
            inferred = "decimal"
        profile["columns"][col] = dict(expected=kind, inferred=inferred,
                                       missing=len(rows)-len(present),
                                       distinct=int(present.nunique()),
                                       padded=int((series != clean).sum()))
        if col in CATEGORIES:
            profile["frequencies"][col] = dict(Counter(series))
        if kind in {"date", "mobile", "HH:MM"}:
            profile["formats"][col] = dict(Counter(
                re.sub("[A-Za-z]{3}", "Mon", re.sub("[0-9]", "D", x)) for x in present))
    return frame, profile


def summarize(outlets, bills, visits):
    months = sorted({r["month"] for r in bills})
    latest = months[-1] if months else None
    dates = [r["visit_date"] for r in visits if r["visit_date"]]
    billed = {r["outlet"] for r in bills}
    positive = {r["outlet"] for r in bills if r["value"]}
    recent = {r["outlet"] for r in bills if r["value"] and r["month"] == latest}
    by_status = {}
    for r in outlets:
        key = r["master_status"] or "unknown"
        group = by_status.setdefault(key, Counter())
        group["outlets"] += 1
        group["positive_latest"] += r["code"] in recent
        group["no_positive_history"] += r["code"] not in positive
        group["no_rows"] += r["code"] not in billed
    phones = Counter(r["phone"] for r in outlets if r["phone"])
    slots = Counter((r["bdm"], r["visit_date"], r["check_in"]) for r in visits
                    if r["visit_date"] and r["check_in"])
    return dict(reference_month=latest, billing_months=months,
                shared_phone_groups=sum(n > 1 for n in phones.values()),
                repeated_bdm_slots=sum(n > 1 for n in slots.values()),
                check_in_hours=Counter(str(r["check_in"].hour) for r in visits if r["check_in"]),
                active_without_rows=[r["code"] for r in outlets
                                     if r["master_status"] == "Active" and r["code"] not in billed],
                positive_latest_other_status=[r["code"] for r in outlets
                                              if r["master_status"] in {"Inactive", "Hold", "Dormant"}
                                              and r["code"] in recent],
                positive_by_month=Counter(r["month"] for r in bills if r["value"]),
                outlets_with_rows=len(billed), outlets_with_positive=len(positive),
                absent_outlet_months=len(outlets)*len(months)-len(bills),
                master_status=by_status,
                territories=Counter(r["town"] or "unknown" for r in outlets),
                assigned=sum(bool(r["inferred_bdm"]) for r in outlets),
                purposes=Counter(r["purpose"] or "unknown" for r in visits),
                visited_outlets=len({r["outlet"] for r in visits}),
                visit_range=[str(min(dates)), str(max(dates))] if dates else [],
                visits_per_month=Counter(d.isoformat()[:7] for d in dates))
