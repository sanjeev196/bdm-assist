"""Run both browsers against independent imports. Never open the project DB."""
import os
import json
from sqlalchemy.orm import Session
from backend import api
import subprocess
import tempfile
import threading
import time
from pathlib import Path

import uvicorn
from fastapi.staticfiles import StaticFiles
from backend.db import database
from backend.ingest import ingest
from backend.main import create_app


def run(width, folder):
    path = folder / "demo.sqlite"
    engine = database(path)
    ingest(engine, report=folder / "quality.json")
    # Freeze only the imported read snapshot during the optional exhaustive DOM audit.
    if os.getenv("AUDIT_ALL"):
        with Session(engine) as session:
            rows = api.dataset(session)
        api.dataset = lambda session: rows
        (folder / "expected.json").write_text(json.dumps({
            o.code: [p.category, p.explanation] for o, _, _, p in rows
        }), encoding="utf8")
    engine.dispose()
    app = create_app(path)
    app.mount("/", StaticFiles(directory="dist", html=True))
    server = uvicorn.Server(uvicorn.Config(app, port=18085, log_level="warning"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    try:
        for _ in range(100):
            if server.started:
                break
            time.sleep(.1)
        if not server.started:
            raise RuntimeError("Test server failed to start")
        for script in ["tests/browser.mjs", "tests/corrections.mjs"]:
            subprocess.run(["node", script], check=True,
                           env=dict(os.environ, WIDTH=str(width), AUDIT_DIR=str(folder)))
    finally:
        server.should_exit = True
        thread.join(10)


original_dataset = api.dataset
for width in [390, 1440]:
    api.dataset = original_dataset
    with tempfile.TemporaryDirectory() as folder:
        run(width, Path(folder))
