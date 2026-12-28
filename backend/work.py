"""Internal field work only. No response model here is a public retailer DTO."""
from datetime import date, datetime, timezone, timedelta
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import (JSON, CheckConstraint, Column, Date, ForeignKey, Index,
                        String, Table, select, text)

from . import db
from .api import manager
from .plans import plans

visits = Table("field_visits", db.metadata,
    Column("id", String, primary_key=True),
    Column("bdm", ForeignKey("bdms.code"), nullable=False),
    Column("outlet", ForeignKey("outlets.code"), nullable=False),
    Column("plan", ForeignKey("beat_plans.id"), unique=True),
    Column("started", String, nullable=False), Column("finished", String),
    Column("status", String, nullable=False),
    Column("template", JSON, nullable=False),
    Column("record", JSON, nullable=False),
    Column("internal", String, nullable=False),
    Column("assessment", String, nullable=False),
    Column("follow", ForeignKey("business_actions.id")),
    CheckConstraint("status in ('in progress','attempted','completed')"))
Index("one_open_visit", visits.c.bdm, visits.c.outlet, unique=True,
      sqlite_where=visits.c.finished.is_(None))

topics = Table("conversation_topics", db.metadata,
    Column("visit", ForeignKey("field_visits.id"), primary_key=True),
    Column("title", String, primary_key=True), Column("answer", String, nullable=False))

actions = Table("business_actions", db.metadata,
    Column("id", String, primary_key=True),
    Column("bdm", ForeignKey("bdms.code"), nullable=False),
    Column("outlet", ForeignKey("outlets.code"), nullable=False),
    Column("visit", ForeignKey("field_visits.id"), nullable=False),
    Column("category", String, nullable=False), Column("description", String, nullable=False),
    Column("party", String, nullable=False), Column("due", Date, nullable=False),
    Column("status", String, nullable=False), Column("resolution", String, nullable=False),
    Column("created", String, nullable=False), Column("modified", String, nullable=False),
    CheckConstraint("status in ('open','completed','cancelled')"))

changes = Table("action_history", db.metadata,
    Column("action", ForeignKey("business_actions.id"), primary_key=True),
    Column("modified", String, primary_key=True),
    Column("due", Date, nullable=False), Column("status", String, nullable=False),
    Column("resolution", String, nullable=False))

TEMPLATES = {
    "General Trade": ["Billing performance", "Demand and stock", "Business blockers"],
    "Mobile Specialist": ["Sales and model demand", "Stock availability", "Pricing and competition"],
    "Premium Reseller": ["Billing performance", "Product availability", "Display and customer experience"],
    "Multi-Yard": ["Billing and business performance", "Stock requirements", "Operational blockers"],
}
PURPOSES = ["Business review", "Follow-up", "Order discussion", "Payment collection",
            "Complaint", "Stock check", "New onboarding"]
OUTCOMES = ["Demand", "Stock", "Pricing or margin", "Complaint", "Distributor support",
            "Payment", "Order", "Other"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, str_max_length=2000)


class Start(Input):
    outlet: str
    plan: str | None = None
    id: str = Field(min_length=12, max_length=64, pattern="^[a-zA-Z0-9-]+$")


class Next(Input):
    category: str = ""
    description: str = ""
    party: Literal["BDM", "Distributor", "Retailer"] = "BDM"
    due: date | None = None
    agreed: bool = False


class Record(Input):
    outcome: Literal["", "Discussion", "Shop closed", "Representative unavailable",
                     "Discussion declined", "Other attempt"] = ""
    purpose: str = "Business review"
    role: str = ""
    context: str = ""
    result: str = ""
    issue: str = ""
    state: Literal["Discussed", "Issue identified", "Resolved"] = "Discussed"
    complaint: str = ""
    amount: float | None = Field(None, ge=0, le=1e12, allow_inf_nan=False)
    product: str = ""
    quantity: int | None = Field(None, gt=0, le=1000000)
    expected: date | None = None
    order: Literal["Enquiry", "Intention", "Reported confirmed order"] = "Enquiry"
    answers: dict[str, Literal["Discussed", "Issue identified", "Not applicable",
                               "Not discussed"]] = Field(default_factory=dict, max_length=5)
    follow: str | None = None
    task: Next | None = None
    internal: str = ""
    assessment: str = ""


class Visit(Start):
    started: datetime
    finished: datetime | None
    status: str
    template: list[str]
    record: Record
    bdm: str
    name: str | None


class Change(Input):
    status: Literal["open", "completed", "cancelled"]
    due: date
    resolution: str = ""


class Action(Change):
    id: str
    visit: str
    bdm: str
    outlet: str
    category: str
    description: str
    party: str
    created: datetime
    modified: datetime
    history: list[Change]
    overdue: bool
    name: str | None


class Work(BaseModel):
    visits: list[Visit]
    actions: list[Action]
    purposes: list[str] = PURPOSES
    categories: list[str] = OUTCOMES


def timestamp():
    return datetime.now(timezone.utc).isoformat()


def today():
    return datetime.now(timezone(timedelta(hours=5, minutes=30))).date()


def require(ok, message, status=422):
    if not ok:
        raise HTTPException(status, message)


def read(s, code):
    names = dict(s.execute(select(db.outlets.c.code, db.outlets.c.name)).all())
    records, tasks = [], []
    for v in s.execute(select(visits).where(visits.c.bdm == code).order_by(visits.c.started.desc())):
        data = dict(v._mapping)
        data["record"] = dict(v.record, internal=data.pop("internal"), assessment=data.pop("assessment"))
        data.pop("follow")
        records.append(Visit(**data, name=names[v.outlet]))
    history = {}
    for row in s.execute(select(changes).join(actions).where(actions.c.bdm == code)
                         .order_by(changes.c.modified)):
        history.setdefault(row.action, []).append(Change(status=row.status, due=row.due,
                                                        resolution=row.resolution))
    for a in s.execute(select(actions).where(actions.c.bdm == code).order_by(actions.c.due)):
        tasks.append(Action(**a._mapping, history=history[a.id], name=names[a.outlet],
                            overdue=a.status == "open" and a.due < today()))
    return Work(visits=records, actions=tasks)


def log(s, key, now, change):
    s.execute(changes.insert().values(action=key, modified=now, **change.model_dump()))


def validate(s, v, r, finish):
    require(r.purpose in PURPOSES, "Choose a visit purpose.")
    require(set(r.answers) <= set(v.template), "Use the topics for this visit.")
    require(not r.issue or r.issue in OUTCOMES, "Choose an outcome category.")
    if r.follow:
        a = s.execute(select(actions).where(actions.c.id == r.follow, actions.c.bdm == v.bdm,
                                            actions.c.outlet == v.outlet)).first()
        require(a and (a.status == "open" or v.follow == a.id), "Choose an open action for this outlet.")
    if not finish:
        return
    require(r.outcome, "Choose what happened.")
    if r.outcome == "Discussion":
        require(r.result, "Briefly describe the discussion outcome.")
        if r.purpose == "Follow-up":
            require(r.follow or r.context, "Choose an action or enter the reason for following up.")
        if r.purpose == "Complaint":
            require(r.complaint and r.context and r.state != "Discussed",
                    "Enter the complaint type, details and resolution status.")
        if r.purpose == "Order discussion":
            require(r.product, "Enter the product discussed.")
        if r.purpose == "Payment collection":
            require(r.context, "Describe the payment discussion.")
        require(r.amount is None or r.purpose == "Payment collection", "Check payment details.")
    if r.task:
        require(r.task.category in OUTCOMES and r.task.due and r.task.description,
                "Add a category, next step and due date or remove the action.")
        require(not r.task.agreed or r.outcome == "Discussion",
                "An attempt can only create an internal reminder.")


def router(session):
    api = APIRouter(prefix="/api/bdms/{code}")

    def write(code: str, s=Depends(session)):
        s.execute(text("BEGIN IMMEDIATE"))
        manager(s, code)
        return s

    @api.get("/work")
    def work(code: str, s=Depends(session)) -> Work:
        manager(s, code)
        return read(s, code)

    @api.post("/visits")
    def start(code: str, body: Start, s=Depends(write)) -> Visit:
        outlet = s.execute(select(db.outlets).where(db.outlets.c.code == body.outlet)).first()
        require(outlet, "Unknown outlet", 404)
        exists = s.scalar(select(visits.c.id).where((visits.c.id == body.id) |
            ((visits.c.bdm == code) & (visits.c.outlet == body.outlet) & visits.c.finished.is_(None))))
        require(not exists, "Visit already started. Refresh to resume.", 409)
        if body.plan is not None:
            changed = s.execute(plans.update().where(plans.c.id == body.plan, plans.c.bdm == code,
                plans.c.outlet == body.outlet, plans.c.status == "planned").values(
                status="in progress", modified=timestamp()))
            require(changed.rowcount, "This plan changed. Refresh and check the date.", 409)
        template = TEMPLATES.get(outlet.category, TEMPLATES["General Trade"]) + [
            "Support and payment", "Next order and agreed actions"]
        data = dict(**body.model_dump(), bdm=code, template=template, status="in progress",
                    started=timestamp(), finished=None, record={})
        s.execute(visits.insert().values(**data, internal="", assessment=""))
        s.commit()
        return Visit(**data, name=outlet.name)

    @api.put("/visits/{key}")
    def update(code: str, key: str, body: Record, finish: bool = False,
               s=Depends(write)) -> Work:
        v = s.execute(select(visits).where(visits.c.id == key, visits.c.bdm == code)).first()
        require(v, "Visit not found", 404)
        require(not v.finished, "Visit already saved. Refresh to see the result.", 409)
        if body.outcome != "Discussion":
            body = Record(outcome=body.outcome, internal=body.internal, assessment=body.assessment,
                          task=body.task, purpose=body.purpose)
        validate(s, v, body, finish)
        now = timestamp()
        status = "in progress"
        if finish:
            status = "completed" if body.outcome == "Discussion" else "attempted"
            if status == "completed":
                body.answers = {t: body.answers.get(t, "Not discussed") for t in v.template}
                for title, answer in body.answers.items():
                    s.execute(topics.insert().values(visit=key, title=title, answer=answer))
            if body.task:
                task = body.task
                aid = uuid4().hex
                change = Change(status="open", due=task.due)
                s.execute(actions.insert().values(id=aid, visit=key, bdm=code, outlet=v.outlet,
                    created=now, modified=now, description=task.description, category=task.category,
                    party=task.party, **change.model_dump()))
                log(s, aid, now, change)
            if v.plan:
                changed = s.execute(plans.update().where(plans.c.id == v.plan,
                    plans.c.status == "in progress").values(status=status, modified=now))
                require(changed.rowcount, "The linked plan has changed.", 409)
        s.execute(visits.update().where(visits.c.id == key).values(
            record=body.model_dump(mode="json", exclude={"internal","assessment"}),
            internal=body.internal, assessment=body.assessment, follow=body.follow,
            status=status, finished=now if finish else None))
        result = read(s, code)
        s.commit()
        return result

    @api.patch("/actions/{key}")
    def change_action(code: str, key: str, body: Change, s=Depends(write)) -> Work:
        now = timestamp()
        a = s.execute(select(actions).where(actions.c.id == key, actions.c.bdm == code)).first()
        require(a and a.status == "open", "Action unavailable or already closed.", 409)
        require(body.status == "open" or body.due == a.due, "Reschedule separately.")
        require(body.status != "open" or body.due != a.due, "Choose a different date.")
        s.execute(actions.update().where(actions.c.id == key).values(
            modified=now, **body.model_dump()))
        log(s, key, now, body)
        result = read(s, code)
        s.commit()
        return result

    return api
