"""Run from project root with python -m tests.browser or python tests/browser.py."""
import os
import sqlite3
import subprocess
import tempfile
import threading
import time
from pathlib import Path

import uvicorn

with tempfile.TemporaryDirectory() as folder:
    path = Path(folder) / "demo.sqlite"
    source = sqlite3.connect("file:data/bdm.sqlite3?mode=ro", uri=True)
    copy = sqlite3.connect(path)
    source.backup(copy)
    source.close()
    copy.close()
    os.environ["BDM_DB"] = str(path)
    server = uvicorn.Server(uvicorn.Config("backend.main:app", port=18085, log_level="warning"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    try:
        for _ in range(100):
            if server.started:
                break
            time.sleep(.1)
        if not server.started:
            raise RuntimeError("Test server failed to start")
        subprocess.run(["node", "tests/browser.mjs"], check=True)
    finally:
        server.should_exit = True
        thread.join(10)
