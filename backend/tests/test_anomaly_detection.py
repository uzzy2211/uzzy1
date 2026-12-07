"""Tests for anomaly detection with normal transactions and deliberately injected anomalies."""
import uuid
from datetime import date
from decimal import Decimal
from fastapi.testclient import TestClient
from app.main import app


def test_injected_anomalies_detected():
    with TestClient(app) as client:
        email = f"anom_{uuid.uuid4().hex[:8]}@finblackbox.ai"
        reg = client.post(
            "/api/auth/register",
            json={
                "email": email,
                "password": "TestPassword123!",
                "full_name": "Anomaly Tester",
                "business_name": "Anomaly Corp",
            },
        )
        assert reg.status_code in (200, 201)
        token = reg.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Insert 10 normal expenses (~$100 each)
        for i in range(10):
            r = client.post(
                "/api/transactions",
                json={
                    "date": f"2026-11-{10 + i:02d}",
                    "description": f"Normal Cloud Usage {i}",
                    "category": "Cloud Infrastructure",
                    "amount": 100.0 + i,
                    "transaction_type": "EXPENSE",
                    "status": "SETTLED",
                },
                headers=headers,
            )
            assert r.status_code in (200, 201)

        # Inject 1: Extreme Z-score & Category Spike ($9,500)
        spike = client.post(
            "/api/transactions",
            json={
                "date": "2026-11-25",
                "description": "Injected Cloud Spike",
                "category": "Cloud Infrastructure",
                "amount": 9500.00,
                "transaction_type": "EXPENSE",
                "status": "SETTLED",
            },
            headers=headers,
        ).json()

        # Inject 2: Unusual High-Value Refund ($3,200)
        refund = client.post(
            "/api/transactions",
            json={
                "date": "2026-11-26",
                "description": "Injected Large Refund",
                "category": "Customer Refund",
                "amount": 3200.00,
                "transaction_type": "REFUND",
                "status": "SETTLED",
            },
            headers=headers,
        ).json()

        scan = client.post("/api/anomalies/scan", headers=headers)
        assert scan.status_code == 200
        data = scan.json()
        assert data["scanned"] == 12
        assert data["flagged"] >= 2

        flagged_ids = {a["id"] for a in data["anomalies"]}
        assert spike["id"] in flagged_ids
        assert refund["id"] in flagged_ids
