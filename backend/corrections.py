"""The newest applied event per field is its effective value, including null."""
from collections import Counter, defaultdict
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import JSON, Column, ForeignKey, Integer, String, Table, select, text

from . import clean, db

events = Table("outlet_corrections", db.metadata,
    Column("id", Integer, primary_key=True),
    Column("outlet", ForeignKey("outlets.code"), nullable=False, index=True),
    Column("bdm", ForeignKey("bdms.code"), nullable=False),
    Column("field", String, nullable=False),
    Column("previous", JSON), Column("value", JSON),
    Column("status", String, nullable=False),
    Column("reason", String), Column("created", String, nullable=False))


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Location(Input):
    latitude: float = Field(strict=True, ge=-90, le=90)
    longitude: float = Field(strict=True, ge=-180, le=180)


class Edit(Input):
    owner: str | None = Field(None, min_length=1, max_length=100)
    phone: str | None = Field(None, max_length=24)
    hours: str | None = Field(None, min_length=1, max_length=80)
    location: Location | None = None


class Proposal(Input):
    field: Literal["master_status", "category", "credit"]
    value: str = Field(min_length=1, max_length=50)
    reason: str = Field(min_length=1, max_length=500)


class Event(BaseModel):
    id: int
    outlet: str
    bdm: str
    field: str
    previous: str | Location | None
    value: str | Location | None
    status: str
    reason: str | None
    created: datetime


def history(s, code=None):
    stmt = select(events).order_by(events.c.id.desc())
    if code:
        stmt = stmt.where(events.c.outlet == code)
    return s.execute(stmt).all()


def effective(o, records):
    location = None if o.latitude is None else dict(latitude=o.latitude, longitude=o.longitude)
    credit = "COD" if o.credit_kind == "COD" else (
        str(o.credit_days) if o.credit_days is not None else None)
    values = dict(owner=o.owner, phone=o.phone, hours=None, location=location,
                  category=o.category, master_status=o.master_status, credit=credit)
    for row in reversed(records):
        if row.status == "applied":
            values[row.field] = row.value
    return values


def overlay(s, rows):
    grouped = defaultdict(list)
    for row in history(s):
        grouped[row.outlet].append(row)
    values = {o.code: effective(o, grouped[o.code]) for o, *_ in rows}
    pairs = Counter((v["location"]["latitude"], v["location"]["longitude"])
                    for v in values.values() if v["location"])
    for o, b, h, p in rows:
        v = values[o.code]
        loc = v["location"] or {}
        flags = list(o.flags)
        for field, label in [("owner", "Owner Name"), ("phone", "Phone"), ("location", "GPS")]:
            if any(r.status == "applied" and r.field == field for r in grouped[o.code]):
                flags = [f for f in flags if f not in ("invalid "+label, "missing "+label)]
                if v[field] is None:
                    flags.append("missing "+label)
        flags = [f for f in flags if f != "shared GPS"]
        if loc and pairs[loc["latitude"], loc["longitude"]] > 1:
            flags.append("shared GPS")
        warnings = flags + [w for w in p.warnings if w not in o.flags]
        profile = dict(o._mapping, owner=v["owner"], phone=v["phone"], hours=v["hours"],
                       latitude=loc.get("latitude"), longitude=loc.get("longitude"), flags=flags)
        yield o, b, h, p.model_copy(update={"warnings": warnings}), profile


def proposal_value(body):
    if body.field == "credit":
        kind, days = clean.credit(body.value)
        if kind:
            return "COD" if kind == "COD" else str(days)
    else:
        value = clean.category(body.value, clean.STATUSES if body.field == "master_status" else clean.TYPES)
        if value:
            return value
    raise HTTPException(422, "Choose an existing status or category, or enter COD or whole credit days.")


def router(session):
    api = APIRouter(prefix="/api/bdms/{bdm}/outlets/{code}/corrections")

    def assigned(s, bdm, code):
        o = s.execute(select(db.outlets).where(db.outlets.c.code == code)).first()
        if not o or not s.scalar(select(db.bdms.c.code).where(db.bdms.c.code == bdm)):
            raise HTTPException(404, "Unknown outlet or BDM")
        if o.inferred_bdm != bdm:
            raise HTTPException(403, "Only the assigned BDM can manage corrections.")
        return o

    @api.get("")
    def audit(bdm: str, code: str, s=Depends(session)) -> list[Event]:
        assigned(s, bdm, code)
        return history(s, code)

    @api.post("")
    def save(bdm: str, code: str, body: Edit | Proposal, s=Depends(session)) -> list[Event]:
        s.execute(text("BEGIN IMMEDIATE"))
        outlet = assigned(s, bdm, code)
        rows = history(s, code)
        current = effective(outlet, rows)
        reason = None
        changes = body.model_dump(exclude_unset=True)
        if isinstance(body, Proposal):
            reason = body.reason
            changes = {body.field: proposal_value(body)}
            if any(r.status == "pending" and r.field == body.field and r.value == changes[body.field]
                   for r in rows):
                raise HTTPException(409, "That request is already pending.")
        elif changes.get("phone") is not None:
            changes["phone"] = clean.phone(body.phone)
            if not changes["phone"]:
                raise HTTPException(422, "Enter a 10-digit mobile number starting with 6–9.")
        now = datetime.now(timezone.utc).isoformat()
        result = []
        for field, value in changes.items():
            if current[field] == value:
                continue
            event = dict(outlet=code, bdm=bdm, field=field, previous=current[field], value=value,
                         status="pending" if reason else "applied", reason=reason, created=now)
            key = s.execute(events.insert().values(**event)).inserted_primary_key[0]
            result.append(Event(id=key, **event))
        if not result:
            raise HTTPException(422, "Change a value before saving.")
        s.commit()
        return result

    return api
