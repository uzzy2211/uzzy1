"""Startup seeding for the documented demo account."""
import csv
import hashlib
from datetime import date
from decimal import Decimal
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.transaction import Transaction
from app.models.user import User

DATASET_PATH = Path(__file__).resolve().parents[3] / "dataset" / "scenario_cashflow_problem.csv"


def make_fingerprint(tx_date: date, amount: Decimal, description: str, tx_type: str) -> str:
    raw = f"{tx_date.isoformat()}|{amount:.2f}|{description.strip().lower()}|{tx_type.upper()}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def seed_demo_data(db: Session) -> None:
    demo = db.query(User).filter(User.email == "demo@finblackbox.ai").first()
    if demo:
        return

    demo = User(
        email="demo@finblackbox.ai",
        full_name="Alex Mercer",
        business_name="FINBLACKBOX Demo Corp",
        hashed_password=hash_password("DemoPass123!"),
        is_demo=True,
    )
    db.add(demo)
    db.commit()
    db.refresh(demo)

    if not DATASET_PATH.exists():
        return

    rows = []
    with open(DATASET_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            tx_date = date.fromisoformat(row["date"])
            amt = Decimal(row["amount"])
            desc = row["description"]
            tx_type = row["transaction_type"].upper()
            rows.append(
                Transaction(
                    user_id=demo.id,
                    external_id=row.get("external_id"),
                    fingerprint=make_fingerprint(tx_date, amt, desc, tx_type),
                    date=tx_date,
                    description=desc,
                    category=row["category"],
                    amount=amt,
                    transaction_type=tx_type,
                    status=row["status"].upper(),
                    vendor_or_customer=row.get("vendor_or_customer"),
                    payment_method=row.get("payment_method", "Bank Transfer"),
                )
            )
    if rows:
        db.bulk_save_objects(rows)
        db.commit()
