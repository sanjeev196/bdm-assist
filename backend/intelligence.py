from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import date, timedelta
from statistics import mean
from typing import Literal

from pydantic import BaseModel
from sqlalchemy import select

from . import db


@dataclass(frozen=True)
class Rules:
    trend: float = 30
    min_positive: int = 2
    inactive: int = 2
    high_value: float = 75
    gap_days: int = 30
    high_priority: float = 50
    medium_priority: float = 25
    weights: tuple = (.30, .25, .25, .20)


class Month(BaseModel):
    month: str
    state: Literal["positive", "zero", "missing"]
    value: int | None
    units: int | None


class Billing(BaseModel):
    series: list[Month]
    total: int
    units: int
    average: float
    latest: Month
    previous: Month | None
    change: int | None
    change_pct: float | None
    comparison: str
    recent_average: float | None
    prior_average: float | None
    trend_change: float | None
    trend_pct: float | None
    last_positive: str | None
    positive_months: int
    gap_months: int


def calendar(first, last):
    months = []
    while first <= last:
        months.append(first)
        day = date.fromisoformat(first + "-01") + timedelta(days=32)
        first = day.isoformat()[:7]
    return months


def billing(months, records):
    series = []
    for month in months:
        value, units = records.get(month, (None, None))
        state = "missing" if value is None else "positive" if value else "zero"
        series.append(Month(month=month, value=value, units=units, state=state))
    values = [m.value or 0 for m in series]
    positive = [i for i, v in enumerate(values) if v]
    previous = series[-2] if len(series) >= 2 else None
    current = series[-1].value
    delta = pct = None
    comparison = "missing observation"
    if previous and previous.value is not None and current is not None:
        delta = current - previous.value
        if previous.value:
            pct = 100 * delta / previous.value
            comparison = "comparable"
        else:
            comparison = "new or resumed" if current else "no activity"
    recent = mean(values[-3:]) if len(values) >= 3 else None
    prior = mean(values[-6:-3]) if len(values) >= 6 else None
    change = recent - prior if prior is not None else None
    return Billing(series=series, total=sum(values), units=sum(m.units or 0 for m in series),
                   average=mean(values), latest=series[-1], previous=previous,
                   change=delta, change_pct=pct, comparison=comparison,
                   recent_average=recent, prior_average=prior, trend_change=change,
                   trend_pct=100 * change / prior if prior else None,
                   last_positive=months[positive[-1]] if positive else None,
                   positive_months=len(positive),
                   gap_months=len(values)-1-positive[-1] if positive else len(values))


class History(BaseModel):
    classification: str = "legacy_unverified"
    reference: date | None
    last: date | None
    days_since: int | None
    total: int
    purposes: dict[str, int]
    closed: int
    unavailable: int
    missing_remarks: int
    missing_duration: int
    cross_territory: int
    recent_remarks: list[str]
    margin_remark: str | None
    note_date: date | None


def history(rows, owner, reference):
    # Query supplies newest first, with undated records last.
    last = rows[0].visit_date if rows else None
    notes = [v.remarks for v in rows if v.remarks]
    return History(reference=reference, last=last,
                   days_since=(reference-last).days if last else None, total=len(rows),
                   purposes=Counter(v.purpose or "unknown" for v in rows),
                   closed=notes.count("shop closed"), unavailable=notes.count("owner not available"),
                   missing_remarks=len(rows)-len(notes),
                   missing_duration=sum(v.duration is None for v in rows),
                   cross_territory=sum(v.bdm != owner for v in rows) if owner else 0,
                   recent_remarks=notes[:3],
                   note_date=next((v.visit_date for v in rows if v.remarks), None),
                   margin_remark=next((n for n in notes if "margin" in n.lower()), None))


def percentiles(values):
    counts = Counter(v for v in values if v)
    below = 0
    ranks = {0: 0}
    for value in sorted(counts):
        ranks[value] = 100 * (below + counts[value]/2) / counts.total()
        below += counts[value]
    return ranks


class Priority(BaseModel):
    explanation: str
    segment: str
    signals: list[str]
    score: float
    category: str
    components: dict[str, float]
    contributions: dict[str, float]
    reasons: list[str]
    confirm_status: bool
    warnings: list[str]
    focus: list[str]
    evidence: str
    source_date: date | None


def explain_priority(b, h, points, parts, rules):
    """Describe the actual weighted drivers without treating missing rows as sales."""
    if not b.total:
        missing = ("There are no billing records" if all(m.value is None for m in b.series)
                   else "There are no recorded purchases above ₹0")
        if h.days_since is None:
            return missing + " and no dated visit to base a priority on."
        if not points["attention"]:
            return missing + " and the last visit was logged on the final day of the records."
        return missing + ", so only the time since the last logged visit counts."

    drivers = sorted(points, key=points.get, reverse=True)
    first, second = drivers[:2]
    gap = b.series[-b.gap_months:] if b.gap_months else []
    gap_reason = "the gap in billing records"
    if gap and all(m.value == 0 for m in gap):
        gap_reason = "consecutive months of ₹0 billing"
    elif any(m.value == 0 for m in gap):
        gap_reason = "a mix of missing bills and ₹0 months"
    complete = all(m.value is not None for m in b.series[-6:])
    reasons = {
        "value": "past purchases compared with other local outlets",
        "decline": "the drop in three-month billing" if complete else
                   "lower three-month totals based on incomplete records",
        "reactivation": gap_reason,
        "attention": "time since the last logged visit",
    }
    if not points[first]:
        return "The available purchase and visit records give no reason to raise priority."
    lead = reasons[first][0].upper() + reasons[first][1:]
    if h.days_since is None:
        return lead + " matters most, and no dated visit is available."
    if first == "reactivation":
        if second == "attention" and points[second]:
            if parts["value"] < 50 and parts["attention"] < 100:
                return lead + " and time since the last logged visit raise priority, but past purchases were modest for this territory."
            return lead + f" and the {h.days_since} days between the last logged visit and the end of the records drive this priority."
        if parts["attention"] < 50:
            return "Priority rises because of " + gap_reason + ", but a visit near the end of the log limits the urgency."
    if first == "value":
        if (points["decline"] and complete and abs(b.trend_pct) < rules.trend
                and second != "decline" and points["decline"] < points[first] / 3):
            return "Past purchases carry the most weight, but the small three-month dip in billing adds little urgency."
        if second == "decline" and points[second]:
            return "Past purchases and " + reasons[second] + " raise priority" + (
                ", but a visit near the end of the log limits the urgency." if parts["attention"] < 50 else ".")
        if not points["decline"]:
            if b.trend_pct is None or b.positive_months < rules.min_positive:
                return "Past purchases matter most, but there is too little billing history to score a decline."
            if b.trend_pct >= 0:
                return "Past purchases matter most, but the recorded three-month totals show no decline."
    if first == "attention" and parts["value"] < 50:
        return "Time since the last logged visit matters most, but past purchases were modest for this territory."
    if points[second]:
        return lead + " and " + reasons[second] + " are the main reasons to review."
    return lead + " is the only factor raising priority."


def recommend(b, h, rank, status, category, flags, rules=Rules()):
    active = bool(b.latest.value)
    react = bool(b.total and b.gap_months >= rules.inactive)
    enough = b.trend_pct is not None and b.positive_months >= rules.min_positive
    trend = b.trend_pct or 0
    signals = [name for name, applies in [
        ("No observed billing", not b.total),
        ("Reactivation opportunity", react),
        ("At risk", enough and trend <= -rules.trend),
        ("High-value active", active and rank >= rules.high_value),
        ("Growing", active and enough and trend >= rules.trend),
    ] if applies]
    if not signals:
        signals.append("Stable active" if active else "Review history")
    decline = min(100, max(0, -trend)) if enough and not react else 0
    gap = min(100, 100*h.days_since/rules.gap_days) if h.days_since is not None else 0
    parts = dict(value=rank, decline=decline, reactivation=100 if react else 0, attention=gap)
    weighted = {k: w * parts[k] for k, w in zip(parts, rules.weights, strict=True)}
    score = round(sum(weighted.values()) / sum(rules.weights), 2)
    points = {k: v / sum(rules.weights) for k, v in weighted.items()}
    warnings = list(flags)
    confirm = status in ("Hold", "Inactive")
    if confirm:
        warnings.append("Confirm account eligibility before a sales visit")
    if (active and status in ("Hold", "Inactive", "Dormant")) or (not b.total and status == "Active"):
        warnings.append("Review master status against observed billing")
    if any(m.value is None for m in b.series):
        warnings.append("Missing months contribute zero to observed averages")
    if not enough:
        warnings.append("Insufficient history for trend scoring")
    if h.cross_territory:
        warnings.append("Recorded visits outside inferred assignment")
    if h.days_since is None:
        warnings.append("No dated visit evidence")
    # Only compare two fully recorded windows in the field briefing.
    recorded = all(m.value is not None for m in b.series[-6:])
    if not b.total:
        evidence = "No purchases recorded"
    elif b.latest.value is None:
        evidence = "Check the gap in billing records"
    elif not b.latest.value:
        evidence = "Latest bill shows ₹0"
    elif recorded and b.trend_pct is not None and abs(trend) >= rules.trend:
        direction = "down" if trend < 0 else "up"
        evidence = f"Three-month billing {direction} {abs(trend):.1f}%"
    else:
        evidence = f"Purchases recorded in {b.positive_months} of {len(b.series)} months"
    focus = []
    if h.note_date and h.recent_remarks:
        note = h.recent_remarks[0]
        if note == "asked for better margin":
            focus.append("Better margins came up. Is that still a concern for your next order?")
        elif note in ("shop closed", "owner not available"):
            focus.append("Check availability before travelling.")
        else:
            focus.append(f"Previous note: “{note}”")
    reasons = [f"Observed total {b.total}, territory percentile {rank:.1f}",
               f"Three-month change {trend:.1f}%" if enough else "Trend evidence insufficient",
               f"{b.positive_months} positive months, trailing gap {b.gap_months} months",
               f"{h.days_since} days since last unverified visit" if h.last else "No dated visit"]
    if react:
        reasons.append("Reactivation replaces decline points")
    return Priority(segment=signals[0], signals=signals, score=score,
                    category="High" if score >= rules.high_priority else
                    "Medium" if score >= rules.medium_priority else "Low",
                    components=parts, reasons=reasons, confirm_status=confirm,
                    contributions=points, explanation=explain_priority(b, h, points, parts, rules),
                    warnings=warnings, focus=focus, evidence=evidence, source_date=h.note_date)


def snapshot(session):
    outlets = session.execute(select(db.outlets)).all()
    bills = defaultdict(dict)
    visits = defaultdict(list)
    for row in session.execute(select(db.billing)):
        bills[row.outlet][row.month] = row.value, row.units
    periods = [m for group in bills.values() for m in group]
    if not periods:
        raise ValueError("Billing data unavailable")
    months = calendar(min(periods), max(periods))
    v = db.visits.c
    reference = None
    for row in session.execute(select(db.visits).order_by(v.visit_date.desc(), v.check_in.desc(), v.id)):
        reference = reference or row.visit_date
        visits[row.outlet].append(row)
    groups = defaultdict(list)
    metrics = {}
    for o in outlets:
        metrics[o.code] = b = billing(months, bills[o.code])
        groups[o.inferred_bdm].append(b.total)
    ranks = {k: percentiles(values) for k, values in groups.items()}
    for o in outlets:
        b = metrics[o.code]
        h = history(visits[o.code], o.inferred_bdm, reference)
        rank = ranks[o.inferred_bdm][b.total] if o.inferred_bdm else 0
        p = recommend(b, h, rank, o.master_status, o.category, o.flags)
        yield o, b, h, p
