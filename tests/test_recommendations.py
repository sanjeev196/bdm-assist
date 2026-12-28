import json

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.db import database
from backend.ingest import ingest
from backend.intelligence import snapshot
from backend.main import create_app


def test_snapshot_and_routes(tmp_path):
    path = tmp_path / "test.db"
    engine = database(path)
    ingest(engine, report=tmp_path / "report.json")
    with Session(engine) as session:
        rows = list(snapshot(session))
        assert len(rows) == 820
        assert sum(h.cross_territory for _, _, h, _ in rows) == 286
        for o, b, h, p in rows:
            assert b.latest.month == "2026-07" and str(h.reference) == "2026-07-31"
            assert 0 <= p.score <= 100 and all(0 <= n <= 100 for n in p.components.values())
            for model in (b, h, p):
                json.dumps(model.model_dump(mode="json"), allow_nan=False)
    engine.dispose()
    with TestClient(create_app(path)) as client:
        def get(url, **params):
            response = client.get("/api/" + url, params=params)
            assert response.status_code == 200, response.text
            return response.json()

        managers = get("bdms")
        assert len(managers) == 12 and "phone" not in managers[0]
        summary = get("bdms/BDM001/summary")
        assert summary["outlets"] == sum(summary["segments"].values()) == 61
        assert (summary["total_value"], summary["total_units"], summary["latest_value"]) == (
            158290000, 1821, 26520000)
        page = get("outlets", bdm_code="BDM001", limit=100)
        items = page["items"]
        assert len(items) == 61
        assert items == sorted(items, key=lambda x: (-x["priority"]["score"], x["code"]))
        assert get("outlets", territory="chennai", offset=2, limit=3)["items"] == items[2:5]
        first = items[0]
        assert get("outlets", search=first["code"], category=first["category"],
                   segment=first["priority"]["segment"],
                   priority=first["priority"]["category"])["items"] == [first]
        assert get("outlets", priority="unknown")["total"] == 0
        assert get("outlets", sort="code", limit=1)["items"][0]["code"] == "OA0001"
        ram = get("outlets/OA0307")["priority"]
        assert (ram["score"], ram["category"]) == (24.88, "Low")
        assert "small three-month dip" in ram["explanation"]
        mobile = get("outlets/OA0521")["priority"]
        assert mobile["score"] == 43.9 and "modest" in mobile["explanation"]
        assert "no dated visit" in get("outlets/OA0807")["priority"]["explanation"]
        karpagam = get("outlets/OA0673")
        priority = karpagam["priority"]
        assert priority["score"] == 54.87 and priority["category"] == "High"
        assert "36 days" in priority["explanation"]
        assert priority["source_date"] == "2026-06-25"
        assert len(priority["focus"]) == 1 and "margins" in priority["focus"][0]
        assert priority["contributions"]["decline"] == 0
        assert priority["evidence"] == "Check the gap in billing records"
        assert "₹0" in get("outlets/OA0148")["priority"]["evidence"]
        assert "33.8%" in get("outlets/OA0036")["priority"]["evidence"]
        profile = get("outlets/OA0011")
        assert profile["priority"]["confirm_status"] and profile["priority"]["score"] == 44.81
        assert profile["billing"] == get("outlets/OA0011/billing")
        profile = get("outlets/OA0023")
        assert profile["history"]["closed"] == 2
        timeline = get("outlets/OA0023/visits", limit=1)
        assert timeline["total"] == profile["history"]["total"]
        assert timeline["items"][0]["classification"] == "legacy_unverified"
        assert timeline["items"][0]["visit_date"] == profile["history"]["last"]
        for url in ["outlets/X", "outlets/X/visits", "outlets/X/billing",
                    "bdms/X/summary", "outlets?bdm_code=X"]:
            assert client.get("/api/" + url).status_code == 404
        assert client.get("/api/outlets?limit=101").status_code == 422
