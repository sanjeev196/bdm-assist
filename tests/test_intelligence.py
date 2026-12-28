import json
from datetime import date

from backend.intelligence import billing, calendar, history, percentiles, recommend


def metrics(*values):
    months = calendar("2025-10", "2026-03")[-len(values):]
    return billing(months, {m: (v, int(v > 0)) for m, v in zip(months, values) if v is not None})


def result(*values, rank=80, status="Active"):
    return recommend(metrics(*values), history([], None, None), rank, status, None, [])


def test_months():
    b = metrics(None, 0, 10, 20, 30, 15)
    assert [m.state for m in b.series[:3]] == ["missing", "zero", "positive"]
    assert b.latest.month == "2026-03" and b.previous.units == 1
    assert (b.total, b.units, b.average, b.change, b.change_pct) == (75, 4, 12.5, -15, -50)
    assert b.recent_average == 65/3 and b.prior_average == 10/3
    assert metrics(1, 0).change_pct == -100
    assert metrics(0, 1).comparison == "new or resumed"
    assert metrics(0, 0).comparison == "no activity"
    for pair in [(0, 1), (0, 0), (None, 1), (1, None), (1,)]:
        row = metrics(*pair)
        assert row.change_pct is row.trend_pct is None
        json.dumps(row.model_dump(), allow_nan=False)


def test_rules():
    p = result(10, 10, 10, 1, None, 0)
    assert p.segment == "Reactivation opportunity" and "At risk" in p.signals
    assert p.components["decline"] == 0 and p.components["reactivation"] == 100
    assert result(10, 10, 10, 1, 1, 1).segment == "At risk"
    assert result(1, 1, 1, 10, 10, 10).segment == "High-value active"
    assert result(1, 1, 1, 10, 10, 10, rank=10).segment == "Growing"
    assert result(1, 1, 1, 1, 1, 1, rank=10).segment == "Stable active"
    assert result(1, 0).segment == "Review history"
    p = result(None, 0, 0, rank=0)
    assert p.segment == "No observed billing" and p.score == 0 and p.warnings
    for status in ["Inactive", "Hold"]:
        assert result(1, status=status).confirm_status


def test_ranks():
    assert percentiles([0, 2, 2, 10, 10**18]) == {0: 0, 2: 25, 10: 62.5, 10**18: 87.5}
