import csv
import json
import shutil

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from backend import db
from backend.ingest import ingest, prepare


@pytest.fixture
def engine(tmp_path):
    engine = db.database(tmp_path / "test.sqlite")
    yield engine
    engine.dispose()


def test_supplied_snapshot(engine, tmp_path):
    report = tmp_path / "report.json"
    first = ingest(engine, report=report)
    second = ingest(engine, report=report)
    assert json.loads(report.read_text(encoding="utf8")) == second
    sizes = {"bdms": 12, "outlets": 820, "billing": 2142, "legacy_visits": 5904}
    for name, n in sizes.items():
        assert first["tables"][name]["inserted"] == n
        info = second["tables"][name]
        assert info["inserted"] == info["rejected_count"] == 0
        assert info["source"] == info["stored"] == info["unchanged"] == n
    assert second["summary"]["reference_month"] == "2026-07"
    assert second["summary"]["assigned"] == 820
    groups = second["tables"]["outlets"]["shared_groups"]
    assert len(groups) == 20 and all(len(g) == 2 for g in groups)
    with engine.connect() as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
        assert not conn.exec_driver_sql("PRAGMA foreign_key_check").all()
        assert conn.scalar(select(func.count()).select_from(db.outlets)
                           .where(db.outlets.c.phone.is_(None))) == 89
        with (db.RAW / "visit-log.csv").open(encoding="utf-8-sig", newline="") as source:
            expected = {r["Visit ID"]: r["Remarks"] or None for r in csv.DictReader(source)}
        actual = conn.execute(select(db.visits.c.id, db.visits.c.remarks)).all()
        assert dict(actual) == expected
        assert set(conn.scalars(select(db.visits.c.classification))) == {"legacy_unverified"}
        for code in ["OA0001", "OA9999"]:
            with pytest.raises(IntegrityError):
                conn.execute(db.billing.insert().values(outlet=code, month="2026-02",
                                                        units=0, value=0))


@pytest.fixture
def raw(tmp_path):
    return shutil.copytree(db.RAW, tmp_path / "raw")


def test_rejections_and_unknowns(engine, raw, tmp_path):
    with (raw / "billing-monthly.csv").open("a") as f:
        f.write("OA9999,2026-02,1,2\nOA0001,2026-02,1,2\nOA0002,2027-01,-1,x\n")
    with (raw / "outlets.csv").open("a") as f:
        f.write("OA9998,,New,Atlantis,,,,,91,100,Maybe\n")
    with (raw / "bdms.csv").open("a") as f:
        f.write("BDM099,Test,Chennai,,\n")
    result = ingest(engine, raw, tmp_path / "quality.json")
    billing = result["tables"]["billing"]
    assert billing["duplicate_key_rows"] == 2
    assert billing["rejected_count"] == 4
    assert {f for row in billing["rejected"] for f in row["reasons"]} == {
        "unknown outlet", "duplicate key", "invalid Units", "invalid Value"}
    with engine.connect() as conn:
        row = conn.execute(select(db.outlets).where(db.outlets.c.code == "OA9998")).one()
        assert row.inferred_bdm is row.latitude is row.longitude is row.town is None
        assert row.master_status is None and row.raw_status == "Maybe"
        assert {"invalid GPS", "unmapped territory", "invalid Type"} <= set(row.flags)
        other = conn.execute(select(db.outlets).where(db.outlets.c.town == "Chennai")).first()
        assert other.inferred_bdm is None and "ambiguous territory" in other.flags


def test_conflict_rolls_back_insert(engine, raw, tmp_path):
    path = tmp_path / "quality.json"
    ingest(engine, raw, path)
    before = path.read_bytes()
    with (raw / "bdms.csv").open("a") as f:
        f.write("BDM099,Test,Unknown,,\n")
    bill = raw / "billing-monthly.csv"
    bill.write_text(bill.read_text().replace("62000", "62001", 1))
    with pytest.raises(ValueError, match="conflicts with stored billing"):
        ingest(engine, raw, path)
    assert path.read_bytes() == before
    with engine.connect() as conn:
        assert conn.scalar(select(func.count()).select_from(db.bdms)) == 12
        assert conn.scalar(select(db.billing.c.value).where(
            db.billing.c.outlet == "OA0001", db.billing.c.month == "2026-02")) == 62000


def test_header_guard(raw):
    (raw / "visit-log.csv").write_text("wrong,columns\n")
    with pytest.raises(ValueError, match="header"):
        prepare(raw)
