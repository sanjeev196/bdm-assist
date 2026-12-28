from collections import Counter
from datetime import date, time
from statistics import mean
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select

from . import db, corrections
from .intelligence import Billing, History, Priority, snapshot


class Manager(BaseModel):
    code: str
    name: str | None
    territory: str | None


class Card(BaseModel):
    availability: bool
    code: str
    name: str | None
    town: str | None
    category: str | None
    master_status: str | None
    inferred_bdm: str | None
    priority: Priority
    latest_value: int | None
    last_visit: date | None


class Profile(Card):
    hours: str | None
    owner: str | None
    phone: str | None
    onboarded: date | None
    credit_kind: str | None
    credit_days: int | None
    latitude: float | None
    longitude: float | None
    raw_status: str | None
    flags: list[str]
    billing: Billing
    history: History


class Visit(BaseModel):
    id: str
    outlet: str
    bdm: str
    visit_date: date | None
    check_in: time | None
    duration: int | None
    purpose: str | None
    remarks: str | None
    classification: Literal["legacy_unverified"]
    flags: list[str]


class Summary(BaseModel):
    manager: Manager
    outlets: int
    month: str
    total_value: int
    total_units: int
    latest_value: int
    latest_positive: int
    segments: dict[str, int]
    priorities: dict[str, int]
    average_score: float | None


def manager(s, code):
    row = s.execute(select(db.bdms).where(db.bdms.c.code == code)).first()
    if row is None:
        raise HTTPException(404, "Unknown BDM")
    return Manager.model_validate(row, from_attributes=True)


def dataset(s):
    try:
        return list(snapshot(s))
    except ValueError as exc:
        raise HTTPException(503, "Intelligence unavailable") from exc


def find(s, code):
    for row in dataset(s):
        if row[0].code == code:
            return row
    raise HTTPException(404, "Unknown outlet")


def card(o, b, h, p):
    return Card(**o._mapping, latest_value=b.latest.value, last_visit=h.last, priority=p,
                availability=bool(h.closed or h.unavailable))


def router(session):
    api = APIRouter(prefix="/api")

    @api.get("/bdms")
    def managers(s=Depends(session)) -> list[Manager]:
        return s.execute(select(db.bdms).order_by(db.bdms.c.code)).all()

    @api.get("/bdms/{bdm_code}/summary")
    def summary(bdm_code: str, s=Depends(session)) -> Summary:
        person = manager(s, bdm_code)
        data = dataset(s)
        pairs = [(b, p) for o, b, h, p in data if o.inferred_bdm == bdm_code]
        return Summary(manager=person, outlets=len(pairs), month=data[0][1].latest.month,
                       total_value=sum(b.total for b, p in pairs),
                       total_units=sum(b.units for b, p in pairs),
                       latest_value=sum(b.latest.value or 0 for b, p in pairs),
                       latest_positive=sum(bool(b.latest.value) for b, p in pairs),
                       segments=Counter(p.segment for b, p in pairs),
                       priorities=Counter(p.category for b, p in pairs),
                       average_score=round(mean(p.score for b, p in pairs), 2) if pairs else None)

    @api.get("/outlets")
    def outlets(bdm_code: str | None = None, territory: str | None = None,
                category: str | None = None, segment: str | None = None,
                priority: str | None = None, search: str = "",
                sort: Literal["priority", "name", "code", "value"] = "priority",
                offset: int = Query(0, ge=0), limit: int = Query(25, ge=1, le=100),
                s=Depends(session)) -> Page:
        if bdm_code:
            manager(s, bdm_code)
        matches = []
        for o, b, h, p, _ in corrections.overlay(s, dataset(s)):
            fields = [(bdm_code, o.inferred_bdm), (territory, o.town),
                      (category, o.category), (segment, p.segment), (priority, p.category)]
            if any(q and q.casefold() != (v or "").casefold() for q, v in fields):
                continue
            text = f"{o.code} {o.name or ''} {o.town or ''}".casefold()
            if not all(term in text for term in search.casefold().split()):
                continue
            key = {"priority": -p.score, "name": (o.name or "").casefold(),
                   "code": o.code, "value": -b.total}[sort]
            matches.append((key, o.code, card(o, b, h, p)))
        matches.sort()
        return Page(total=len(matches), items=[r[2] for r in matches[offset:offset+limit]])

    @api.get("/outlets/{outlet_code}")
    def profile(outlet_code: str, s=Depends(session)) -> Profile:
        row = next((r for r in corrections.overlay(s, dataset(s)) if r[0].code == outlet_code), None)
        if row is None:
            raise HTTPException(404, "Unknown outlet")
        o, b, h, p, fields = row
        return Profile(**fields, billing=b, history=h, priority=p,
                       availability=bool(h.closed or h.unavailable),
                       latest_value=b.latest.value, last_visit=h.last)

    @api.get("/outlets/{outlet_code}/billing")
    def billing(outlet_code: str, s=Depends(session)) -> Billing:
        return find(s, outlet_code)[1]

    @api.get("/outlets/{outlet_code}/visits")
    def timeline(outlet_code: str, offset: int = Query(0, ge=0),
                 limit: int = Query(25, ge=1, le=100), s=Depends(session)) -> Timeline:
        if not s.scalar(select(db.outlets.c.code).where(db.outlets.c.code == outlet_code)):
            raise HTTPException(404, "Unknown outlet")
        v = db.visits.c
        query = select(db.visits).where(v.outlet == outlet_code)
        total = s.scalar(select(func.count()).select_from(query.subquery()))
        rows = s.execute(query.order_by(v.visit_date.desc(), v.check_in.desc(), v.id)
                         .offset(offset).limit(limit)).mappings()
        return Timeline(total=total, items=list(rows))

    return api


class Page(BaseModel):
    total: int
    items: list[Card]


class Timeline(BaseModel):
    total: int
    items: list[Visit]
