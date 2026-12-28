from fastapi.testclient import TestClient
from sqlalchemy import select

from backend import db
from backend.ingest import ingest
from backend.main import create_app


def test_private_corrections(tmp_path):
    path = tmp_path / "outlet.sqlite"
    engine = db.database(path)
    report = tmp_path / "quality.json"
    ingest(engine, report=report)
    profile = "/api/outlets/OA0673"
    url = "/api/bdms/BDM002/outlets/OA0673/corrections"
    other = url.replace("BDM002", "BDM001")
    with engine.connect() as conn:
        source = conn.execute(select(db.outlets)).all()
    with engine.begin() as conn:
        conn.exec_driver_sql("""CREATE TRIGGER reject_second BEFORE INSERT ON outlet_corrections
            WHEN NEW.field='hours' BEGIN SELECT RAISE(ABORT, 'test failure'); END""")
    with TestClient(create_app(path), raise_server_exceptions=False) as c:
        assert c.post(url, json={"owner":"Rollback", "hours":"Morning"}).status_code == 500
        assert c.get(url).json() == []
    with engine.begin() as conn:
        conn.exec_driver_sql("DROP TRIGGER reject_second")
    with TestClient(create_app(path)) as c:
        old = c.get(profile).json()
        assert c.get(other).status_code == 403
        assert c.post(other, json={"owner":"Test"}).status_code == 403
        for invalid in [{"phone":"123"}, {"owner":" "}, {"master_status":"Active"},
                        {"location":{"latitude":91,"longitude":70}}, {"location":{"latitude":10}},
                        {"hours":" "}, {"bdm":"BDM001"}, {"field":"credit","value":"-1","reason":"wrong"}]:
            assert c.post(url, json=invalid).status_code == 422
        assert c.get(url).json() == []
        edit = dict(owner="Demo Owner", phone="+91 90000 00000", hours="Weekdays 10–12",
                    location=dict(latitude=10.5, longitude=78.2))
        assert c.post(url, json=edit).status_code == 200
        assert c.post(url, json=edit).status_code == 422
        log = c.get(url).json()
        assert len(log) == 4
        owner = next(x for x in log if x["field"] == "owner")
        assert owner["previous"] == old["owner"] and owner["value"] == edit["owner"]
        assert owner["outlet"] == "OA0673" and owner["bdm"] == "BDM002" and owner["created"]
        for field, value in [("master_status","Active"),("category","General Trade"),("credit","77")]:
            proposal = dict(field=field,value=value,reason="Please review")
            assert c.post(url, json=proposal).json()[0]["status"] == "pending"
            assert c.post(url, json=proposal).status_code == 409
        assert c.post(url,json={"owner":None}).json()[0]["previous"] == "Demo Owner"
    ingest(engine, report=report)
    with TestClient(create_app(path)) as c:
        new = c.get(profile).json()
        assert new["owner"] is None and new["phone"] == "9000000000"
        assert new["hours"] == edit["hours"] and new["latitude"] == 10.5
        for key in ("category","master_status","credit_kind","credit_days"):
            assert old[key] == new[key]
        assert old["priority"]["score"] == new["priority"]["score"]
        assert c.post(url,json=dict(hours=None,phone=None,location=None)).status_code == 200
        cleared = c.get(profile).json()
        assert all(cleared[k] is None for k in ("hours","phone","latitude","longitude"))
        assert "missing GPS" in cleared["flags"]
        peer = c.get("/api/outlets/OA0001").json()
        point = {k:peer[k] for k in ("latitude","longitude")}
        assert c.post(url,json={"location":point}).status_code == 200
        for code in ("OA0001","OA0673"):
            assert "shared GPS" in c.get("/api/outlets/"+code).json()["flags"]
        assert c.post(url,json={"location":None}).status_code == 200
        assert "shared GPS" not in c.get("/api/outlets/OA0001").json()["flags"]
    with engine.connect() as conn:
        assert conn.execute(select(db.outlets)).all() == source
        assert not conn.exec_driver_sql("PRAGMA foreign_key_check").all()
    engine.dispose()
