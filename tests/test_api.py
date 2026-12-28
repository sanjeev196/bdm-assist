from fastapi.testclient import TestClient

from backend.db import database
from backend.ingest import ingest
from backend.main import create_app


def test_health_before_and_after_ingestion(tmp_path):
    path = tmp_path / "health.sqlite"
    with TestClient(create_app(path)) as client:
        assert client.get("/health").json() == {"status": "ok"}
        response = client.get("/health/db")
        assert response.status_code == 503
        assert response.json() == {"detail": "Database not ready"}
        engine = database(path)
        try:
            ingest(engine, report=tmp_path / "quality.json")
        finally:
            engine.dispose()
        for url in ["/health", "/health/db"]:
            response = client.get(url)
            assert response.status_code == 200
            assert response.json() == {"status": "ok"}
