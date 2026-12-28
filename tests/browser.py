"""Run both browsers against independent imports. Never open the project DB."""
import os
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
        subprocess.run(["node", "tests/browser.mjs"], check=True, env=dict(os.environ, WIDTH=str(width)))
    finally:
        server.should_exit = True
        thread.join(10)


for width in [390, 1440]:
    with tempfile.TemporaryDirectory() as folder:
        run(width, Path(folder))
