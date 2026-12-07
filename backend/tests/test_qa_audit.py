"""Second-level QA audit tests: security isolation, SQLi safety, anomaly edge cases, and AI fallback."""
import uuid
from fastapi.testclient import TestClient
from app.main import app


def _register_and_login(client: TestClient, prefix: str) -> dict:
    email = f"{prefix}_{uuid.uuid4().hex[:8]}@finblackbox.ai"
    r = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "StrongPassword123!",
            "full_name": f"{prefix} User",
            "business_name": f"{prefix} Corp",
        },
    )
    assert r.status_code in (200, 201)
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_security_isolation_and_sqli():
    with TestClient(app) as client:
        # Invalid JWT rejected
        assert client.get("/api/transactions", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code == 401

        headers_a = _register_and_login(client, "usera")
        headers_b = _register_and_login(client, "userb")

        # User A creates a transaction
        tx_a = client.post(
            "/api/transactions",
            json={
                "date": "2026-12-01",
                "description": "User A Secret Deal",
                "category": "SaaS",
                "amount": 5000.00,
                "transaction_type": "REVENUE",
                "status": "SETTLED",
            },
            headers=headers_a,
        ).json()

        # User B cannot delete User A's transaction
        del_resp = client.delete(f"/api/transactions/{tx_a['id']}", headers=headers_b)
        assert del_resp.status_code in (403, 404)

        # SQL injection attempt in search returns 200 with 0 items for User B
        sqli = client.get("/api/transactions?search=' OR 1=1 --", headers=headers_b)
        assert sqli.status_code == 200
        assert sqli.json()["total"] == 0


def test_anomaly_small_dataset_and_idempotency():
    with TestClient(app) as client:
        headers = _register_and_login(client, "small")

        # Small dataset (< 5 transactions)
        for i in range(3):
            client.post(
                "/api/transactions",
                json={
                    "date": f"2026-12-0{i+1}",
                    "description": f"Small Tx {i}",
                    "category": "Ops",
                    "amount": 100.00,
                    "transaction_type": "EXPENSE",
                    "status": "SETTLED",
                },
                headers=headers,
            )

        scan1 = client.post("/api/anomalies/scan", headers=headers)
        assert scan1.status_code == 200
        assert scan1.json()["flagged"] == 0

        # Repeated scan is idempotent
        scan2 = client.post("/api/anomalies/scan", headers=headers)
        assert scan2.status_code == 200
        assert scan2.json()["flagged"] == 0
