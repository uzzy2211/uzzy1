"""Integration tests for FINBLACKBOX AI FastAPI endpoints."""
from fastapi.testclient import TestClient
from app.main import app


def test_full_api_flow():
    with TestClient(app) as client:
        # 1. Health check
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

        # 2. Demo login
        r = client.post("/api/auth/demo")
        assert r.status_code == 200
        token = r.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 3. Dashboard summary
        r = client.get("/api/dashboard/summary", headers=headers)
        assert r.status_code == 200
        summary = r.json()
        assert summary["transaction_count"] > 0

        # 4. Anomaly scan
        r = client.post("/api/anomalies/scan", headers=headers)
        assert r.status_code == 200
        assert r.json()["scanned"] > 0

        # 5. 5-Agent Investigation
        r = client.post(
            "/api/investigations",
            json={"query": "Why is realized cash flow lower than accounting profit?"},
            headers=headers,
        )
        assert r.status_code == 200
        inv = r.json()
        assert len(inv["agent_reports"]) == 4
        assert inv["risk_level"] in ("LOW", "MEDIUM", "HIGH", "CRITICAL")
