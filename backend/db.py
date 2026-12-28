import os
from pathlib import Path

from sqlalchemy import (JSON, CheckConstraint, Column, Date, Float, ForeignKey,
                        Integer, MetaData, String, Table, Time, URL, create_engine, event)

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data/raw"
REPORT = ROOT / "data/reports/quality.json"
metadata = MetaData()

bdms = Table("bdms", metadata,
    Column("code", String, primary_key=True),
    Column("name", String), Column("territory", String),
    Column("phone", String), Column("joined", Date),
    Column("flags", JSON, nullable=False))

outlets = Table("outlets", metadata,
    Column("code", String, primary_key=True),
    Column("name", String), Column("category", String), Column("town", String),
    Column("owner", String), Column("phone", String), Column("onboarded", Date),
    Column("credit_kind", String), Column("credit_days", Integer),
    Column("latitude", Float), Column("longitude", Float),
    Column("master_status", String), Column("raw_status", String),
    Column("inferred_bdm", ForeignKey("bdms.code")),
    Column("flags", JSON, nullable=False),
    CheckConstraint("credit_days >= 0"),
    CheckConstraint("latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180"))

billing = Table("billing", metadata,
    Column("outlet", ForeignKey("outlets.code"), primary_key=True),
    Column("month", String, primary_key=True),
    Column("units", Integer, nullable=False), Column("value", Integer, nullable=False),
    CheckConstraint("units >= 0 AND value >= 0"))

visits = Table("legacy_visits", metadata,
    Column("id", String, primary_key=True),
    Column("bdm", ForeignKey("bdms.code"), nullable=False),
    Column("outlet", ForeignKey("outlets.code"), nullable=False),
    Column("visit_date", Date), Column("check_in", Time), Column("duration", Integer),
    Column("purpose", String), Column("remarks", String),
    Column("classification", String, nullable=False),
    Column("flags", JSON, nullable=False),
    CheckConstraint("duration >= 0"),
    CheckConstraint("classification = 'legacy_unverified'"))


def database(path=None):
    path = path or os.getenv("BDM_DB") or ROOT / "data/bdm.sqlite3"
    engine = create_engine(URL.create("sqlite", database=str(path)))

    @event.listens_for(engine, "connect")
    def enable_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    return engine
