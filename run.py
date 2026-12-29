"""Launch the local Intersect review build from a source checkout."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import venv

ROOT = Path(__file__).resolve().parent
ENV = ROOT / ".venv"
PYTHON = ENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def launch():
    os.chdir(ROOT)
    if sys.version_info[:2] != (3, 13):
        sys.exit("Run this script with Python 3.13.")
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        sys.exit("Install Node.js 24 with npm and reopen your terminal.")
    if not PYTHON.exists():
        venv.create(ENV, with_pip=True)
    subprocess.run([PYTHON, "-m", "pip", "install", "-r", "requirements.txt"], check=True)
    subprocess.run([npm, "ci", "--include=dev", "--no-audit", "--no-fund"], check=True)
    subprocess.run([npm, "run", "build"], check=True)
    os.environ["BDM_DB"] = str(ROOT / "data/review.sqlite3")
    subprocess.run([PYTHON, "-m", "backend.ingest"], check=True)
    subprocess.run([PYTHON, "-m", "backend.review"], check=True)


if __name__ == "__main__":
    try:
        launch()
    except KeyboardInterrupt:
        pass
    except subprocess.CalledProcessError as error:
        sys.exit(error.returncode)
