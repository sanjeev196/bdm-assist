from fastapi.testclient import TestClient
from backend.db import database
from backend.ingest import ingest
from backend.main import create_app


def test_plans(tmp_path):
    path = tmp_path / "beat.db"
    def load():
        engine = database(path)
        ingest(engine, report=tmp_path / "report.json")
        engine.dispose()

    load()
    url = "/api/bdms/BDM001/plans"
    other = url.replace("001", "002")
    week = "?start=2026-12-28&end=2027-01-03"
    body = dict(day="2026-12-28", outlet="OA0023")
    with TestClient(create_app(path)) as c:
        for bad in ["2026-02-30", "20260203", 0]:
            assert c.post(url, json=dict(body, day=bad)).status_code == 422
        assert c.post(url, json=dict(body, outlet="bad")).status_code == 404
        assert c.post(url.replace("001", "999"), json=body).status_code == 404
        assert c.get(url+"?start=2026-12-28&end=2026-12-27").status_code == 422
        first = c.post(url, json=body)
        assert first.status_code == 201 and first.json()["availability"]
        key = "/" + first.json()["id"]
        assert c.post(url, json=body).status_code == 409
        assert c.post(url, json=dict(body, day="2027-01-04")).status_code == 201
        assert c.get(other+week).json() == []
        assert c.delete(other+key).status_code == 404
        assert c.patch(url+key, json={"day":"2027-01-04"}).status_code == 409
        assert c.patch(url+key, json={"day":"2027-01-03"}).status_code == 200
    load()
    with TestClient(create_app(path)) as c:
        row, = c.get(url+week).json()
        assert row["day"] == "2027-01-03" and row["status"] == "planned"
        assert c.delete(url+key).status_code == 204
        assert c.get(url+week).json() == []
        other_day, = c.get(url+"?start=2027-01-04&end=2027-01-04").json()
        assert c.patch(url+"/"+other_day["id"], json={"day":"2027-01-03"}).status_code == 200
