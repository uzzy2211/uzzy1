"""Comprehensive backend API tests covering auth, CRUD, upload, anomalies, and investigations."""
import io
import uuid
from fastapi.testclient import TestClient
from app.main import app


def test_complete_backend_suite():
    with TestClient(app) as client:
        # 1. Docs & Health
        assert client.get("/docs").status_code == 200
        assert client.get("/api/health").status_code == 200

        # 2. Unauthenticated access rejected
        assert client.get("/api/auth/me").status_code == 401
        assert client.get("/api/transactions").status_code == 401

        # 3. User Registration & Login
        email = f"test_{uuid.uuid4().hex[:8]}@finblackbox.ai"
        password = "TestPassword123!"
        reg = client.post(
            "/api/auth/register",
            json={"email": email, "password": password, "full_name": "Test User", "business_name": "Test Corp"},
        )
        assert reg.status_code in (200, 201), reg.text

        login = client.post("/api/auth/login", json={"email": email, "password": password})
        assert login.status_code == 200, login.text
        token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        me = client.get("/api/auth/me", headers=headers)
        assert me.status_code == 200
        assert me.json()["email"] == email

        # 4. Transaction CRUD
        create_tx = client.post(
            "/api/transactions",
            json={
                "date": "2026-12-01",
                "description": "Test SaaS Revenue",
                "category": "SaaS Subscriptions",
                "amount": 1500.50,
                "transaction_type": "REVENUE",
                "status": "SETTLED",
                "payment_method": "Stripe",
            },
            headers=headers,
        )
        assert create_tx.status_code in (200, 201), create_tx.text
        tx_id = create_tx.json()["id"]

        list_tx = client.get("/api/transactions", headers=headers)
        assert list_tx.status_code == 200
        assert any(t["id"] == tx_id for t in list_tx.json()["items"])

        del_tx = client.delete(f"/api/transactions/{tx_id}", headers=headers)
        assert del_tx.status_code in (200, 204), del_tx.text

        # 5. CSV Upload
        csv_content = (
            "date,description,category,amount,transaction_type,status,payment_method\n"
            "2026-12-02,Cloud Hosting,Cloud Infrastructure,500.00,EXPENSE,SETTLED,Card\n"
            "2026-12-03,Enterprise Deal,Enterprise Licensing,5000.00,REVENUE,PENDING,Wire\n"
        )
        upload = client.post(
            "/api/upload/transactions",
            files={"file": ("test.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")},
            headers=headers,
        )
        assert upload.status_code == 200, upload.text
        upload_data = upload.json()
        assert upload_data.get("imported", upload_data.get("inserted", 0)) >= 2

        # 6. Dashboard Summary (Decimal calculations)
        summary = client.get("/api/dashboard/summary", headers=headers)
        assert summary.status_code == 200
        s = summary.json()
        assert float(s["total_revenue"]) == 5000.00
        assert float(s["pending_receivables"]) == 5000.00
        assert float(s["operating_expenses"]) == 500.00

        # 7. Anomaly Scan & List
        scan = client.post("/api/anomalies/scan", headers=headers)
        assert scan.status_code == 200
        anomalies = client.get("/api/anomalies", headers=headers)
        assert anomalies.status_code == 200

        # 8. 5-Agent Investigation & History & Download
        inv = client.post(
            "/api/investigations",
            json={"query": "Why is realized cash flow lower than accounting profit?"},
            headers=headers,
        )
        assert inv.status_code == 200, inv.text
        inv_data = inv.json()
        assert len(inv_data["agent_reports"]) == 4
        inv_id = inv_data["id"]

        history = client.get("/api/investigations", headers=headers)
        assert history.status_code == 200
        assert any(i["id"] == inv_id for i in history.json())

        download = client.get(f"/api/investigations/{inv_id}/download", headers=headers)
        assert download.status_code == 200
