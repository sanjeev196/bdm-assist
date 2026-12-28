from datetime import date, datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, BeforeValidator
from typing import Annotated
from sqlalchemy import Column, Date, ForeignKey, String, Table, UniqueConstraint, select
from sqlalchemy.exc import IntegrityError

from . import db
from .api import manager

plans = Table("beat_plans", db.metadata,
    Column("id", String, primary_key=True),
    Column("bdm", ForeignKey("bdms.code"), nullable=False),
    Column("outlet", ForeignKey("outlets.code"), nullable=False),
    Column("day", Date, nullable=False),
    Column("status", String, nullable=False),
    Column("created", String, nullable=False),
    Column("modified", String, nullable=False),
    UniqueConstraint("bdm", "outlet", "day"))


def iso(value):
    if not isinstance(value, str) or len(value) != 10 or value[4] != "-" or value[7] != "-":
        raise ValueError("Use YYYY-MM-DD")
    return value


Day = Annotated[date, BeforeValidator(iso)]


class Move(BaseModel):
    model_config = ConfigDict(extra="forbid")
    day: Day


class Create(Move):
    outlet: str


class Plan(BaseModel):
    id: str
    outlet: str
    bdm: str
    day: date
    status: str
    created: datetime
    modified: datetime
    name: str | None
    town: str | None
    master_status: str | None
    availability: bool


v = db.visits.c
o = db.outlets.c
reminder = select(v.id).where(v.outlet == plans.c.outlet,
    v.remarks.in_(["shop closed", "owner not available"])).exists()
query = select(plans, o.name, o.town, o.master_status,
               reminder.label("availability")).join(db.outlets, plans.c.outlet == o.code)


def save(s, statement, key):
    try:
        if not s.execute(statement).rowcount:
            raise HTTPException(404, "Plan not found")
        row = s.execute(query.where(plans.c.id == key)).one()
        s.commit()
        return row
    except IntegrityError:
        s.rollback()
        raise HTTPException(409, "Already planned for that day. Choose another date.") from None


def router(session):
    api = APIRouter(prefix="/api/bdms/{code}/plans")

    @api.get("")
    def get(code: str, start: Day, end: Day, s=Depends(session)) -> list[Plan]:
        manager(s, code)
        if not 0 <= (end-start).days < 31:
            raise HTTPException(422, "Choose 1 to 31 days inclusive")
        return s.execute(query.where(plans.c.bdm == code, plans.c.status != "cancelled", plans.c.day.between(start, end))
                         .order_by(plans.c.day, plans.c.created, plans.c.id)).all()

    @api.post("", status_code=201)
    def create(code: str, body: Create, s=Depends(session)) -> Plan:
        manager(s, code)
        if not s.scalar(select(o.code).where(o.code == body.outlet)):
            raise HTTPException(404, "Unknown outlet")
        key = uuid4().hex
        now = datetime.now(timezone.utc).isoformat()
        cancelled = s.scalar(select(plans.c.id).where(plans.c.bdm == code,
            plans.c.outlet == body.outlet, plans.c.day == body.day, plans.c.status == "cancelled"))
        if cancelled:
            return save(s, plans.update().where(plans.c.id == cancelled, plans.c.status == "cancelled")
                        .values(status="planned", modified=now), cancelled)
        return save(s, plans.insert().values(id=key, bdm=code, **body.model_dump(),
                    status="planned", created=now, modified=now), key)

    @api.patch("/{key}")
    def move(code: str, key: str, body: Move, s=Depends(session)) -> Plan:
        manager(s, code)
        # A cancelled, unstarted slot must not block another date change.
        current = select(plans.c.outlet).where(plans.c.bdm == code,
            plans.c.id == key, plans.c.status == "planned").scalar_subquery()
        s.execute(plans.delete().where(plans.c.bdm == code, plans.c.day == body.day,
            plans.c.status == "cancelled", plans.c.outlet == current))
        return save(s, plans.update().where(plans.c.bdm == code, plans.c.id == key, plans.c.status == "planned")
                    .values(day=body.day, modified=datetime.now(timezone.utc).isoformat()), key)

    @api.delete("/{key}", status_code=204)
    def remove(code: str, key: str, s=Depends(session)):
        manager(s, code)
        if not s.execute(plans.update().where(plans.c.bdm == code, plans.c.id == key,
                plans.c.status == "planned").values(status="cancelled",
                modified=datetime.now(timezone.utc).isoformat())).rowcount:
            raise HTTPException(404, "Plan not found")
        s.commit()

    return api
