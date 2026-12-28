from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .db import database, metadata
from .api import router
from .plans import plans, router as plan_router
from . import work, corrections


def create_app(path=None):
    engine = database(path)

    @asynccontextmanager
    async def lifespan(app):
        for table in (plans, work.visits, work.actions, work.topics, work.changes, corrections.events):
            table.create(engine, checkfirst=True)
        yield
        engine.dispose()

    app = FastAPI(title="BDM Assist", lifespan=lifespan)

    def session():
        with Session(engine) as current:
            yield current

    @app.get("/health")
    def health():
        return {"status": "ok"}

    @app.get("/health/db")
    def database_health(current: Session = Depends(session)):
        try:
            conn = current.connection()
            if conn.exec_driver_sql("PRAGMA foreign_keys").scalar() != 1:
                raise HTTPException(503, "Database not ready")
            for table in metadata.tables.values():
                if table in (plans, work.visits, work.actions, work.topics, work.changes, corrections.events):
                    current.execute(select(table).limit(1))
                    continue
                if current.execute(select(table).limit(1)).first() is None:
                    raise HTTPException(503, "Database not ready")
        except SQLAlchemyError:
            raise HTTPException(503, "Database not ready") from None
        return {"status": "ok"}

    app.include_router(router(session))
    app.include_router(plan_router(session))
    app.include_router(work.router(session))
    app.include_router(corrections.router(session))
    return app


app = create_app()
