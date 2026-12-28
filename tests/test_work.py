from fastapi.testclient import TestClient
from sqlalchemy import select
from backend import db, work
from backend.ingest import ingest
from backend.main import create_app

base = "/api/bdms/BDM001"
url = base + "/visits"
plans = base + "/plans"
span = "?start=2026-01-01&end=2026-01-07"


def test_field_work(tmp_path):
    path = tmp_path / "work.db"
    engine = db.database(path)
    ingest(engine, report=tmp_path / "quality.json")
    with TestClient(create_app(path)) as c:
        assert c.get(base+"/work").json()["actions"] == []
        p = c.post(plans, json=dict(outlet="OA0159",day="2026-01-01")).json()
        start = dict(id="visit-key-001", plan=p["id"],outlet=p["outlet"])
        v = c.post(url, json=start).json()
        assert len(v["template"]) == 5
        assert c.post(url,json=start).status_code == 409
        assert c.get(plans+span).json()[0]["status"] == "in progress"
        assert c.delete(plans+"/"+p["id"]).status_code == 404
        target = url+"/"+v["id"]
        end = target+"?finish=true"
        assert c.put(end,json={"outcome":"Discussion"}).status_code == 422
        assert c.put(target,json={"answers":{str(i):"Discussed" for i in range(6)}}).status_code == 422
        assert c.put(target,json={"outcome":"Discussion","answers":{"wrong":"Discussed"}}).status_code == 422
        body = dict(outcome="Discussion", purpose="Complaint", complaint="Supply",
                    context="Delivery delayed", result="Check dispatch", issue="Complaint",
                    state="Issue identified", internal="private", assessment="sensitive",
                    answers={v["template"][0]:"Issue identified"},
                    task=dict(description="Check delivery",category="Complaint",
                              party="Distributor",due="2020-01-01",agreed=True))
        assert c.put(target,json=body).status_code == 200
    with TestClient(create_app(path)) as c:
        draft = c.get(base+"/work").json()["visits"][0]
        assert draft["record"]["context"] == body["context"] and not draft["finished"]
        with engine.begin() as conn:
            conn.execute(work.plans.update().values(status="planned"))
        assert c.put(end,json=body).status_code == 409
        with engine.begin() as conn:
            assert not conn.execute(select(work.actions)).all()
            assert not conn.execute(select(work.topics)).all()
            conn.execute(work.plans.update().values(status="in progress"))
        result = c.put(end,json=body).json()
        assert c.put(end,json=body).status_code == 409
        assert c.post(url,json=start).status_code == 409
        assert c.get(plans+span).json()[0]["status"] == "completed"
        assert len(result["visits"][0]["record"]["answers"]) == 5
        a, = result["actions"]
        assert a["overdue"] and a["visit"] == v["id"]
        with engine.connect() as conn:
            row = conn.execute(select(work.visits)).one()
            assert "internal" not in row.record and "assessment" not in row.record
            assert row.internal == "private" and row.record["task"]["agreed"]
        follow = c.post(url,json=dict(id="visit-key-002",outlet="OA0159")).json()
        assert not follow["plan"]
        assert c.put(url+"/"+follow["id"]+"?finish=true",json=dict(
            purpose="Follow-up",follow=a["id"],outcome="Discussion",result="Goods received")).status_code==200
        action = base+"/actions/"+a["id"]
        change = dict(due="2099-01-01",status="open")
        assert not c.patch(action,json=change).json()["actions"][0]["overdue"]
        change.update(status="completed",resolution="Received")
        assert c.patch(action,json=change).status_code == 200
        for i, reason in enumerate(["Shop closed","Representative unavailable"]):
            p = c.post(plans,json=dict(outlet="OA0159",day=f"2026-01-0{i+2}")).json()
            v = c.post(url,json=dict(id=f"attempt-key-{i}",plan=p["id"],outlet="OA0159")).json()
            attempt = c.put(url+"/"+v["id"]+"?finish=true",json={"outcome":reason}).json()["visits"][0]
            assert attempt["status"]=="attempted" and attempt["record"]["answers"]=={}
        ingest(engine, report=tmp_path / "quality.json")
        assert [r["status"] for r in c.get(plans+span).json()]==["completed","attempted","attempted"]
        data=c.get(base+"/work").json()
        assert len(data["visits"])==4 and data["visits"][2]["record"]["follow"]==a["id"]
        assert len(data["actions"][0]["history"])==3
        assert c.get("/api/bdms/BDM002/work").json()["visits"]==[]
        for i, purpose in enumerate(["Payment collection", "Order discussion"]):
            key = f"business-key-{i}"
            assert c.post(url,json=dict(id=key,outlet="OA0159")).status_code == 200
            finish = url+"/"+key+"?finish=true"
            record = dict(outcome="Discussion", purpose=purpose, result="Discussed")
            assert c.put(finish,json=record).status_code == 422
            if i == 0:
                record.update(context="Reported collection", amount=100.50)
            else:
                record.update(product="Demo handset", quantity=2, order="Intention",
                              task=dict(category="Order",description="Check stock",due="2099-02-01"))
            saved = c.put(finish,json=record).json()
            assert saved["visits"][0]["record"]["purpose"] == purpose
        pending = next(x for x in saved["actions"] if x["status"]=="open")
        cancel = dict(status="cancelled",due=pending["due"],resolution="No longer needed")
        assert c.patch(base+"/actions/"+pending["id"],json=cancel).status_code == 200
        with engine.connect() as conn:
            assert len(conn.execute(select(db.visits)).all()) == 5904
    engine.dispose()
