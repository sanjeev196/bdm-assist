"""Serve the built UI after all API routes on one loopback port."""
import uvicorn
from fastapi.staticfiles import StaticFiles

from .db import ROOT
from .main import app

if __name__ == "__main__":
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True))
    uvicorn.run(app, host="127.0.0.1", port=8765)
