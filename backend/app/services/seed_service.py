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

# Resolve dataset path.
# In Docker (WORKDIR /app, build context = repo root):
#   seed_service.py → /app/app/services/  → parents[1] = /app → /app/dataset/
# In local dev (backend/app/services/):
#   seed_service.py → backend/app/services/ → parents[1] = backend/ → no dataset there
#   so we walk up one more level to the repo root if needed.
_HERE = Path(__file__).resolve().parent      # …/services
_APP_ROOT = _HERE.parents[1]                 # /app  (Docker) or backend/  (local)
_DATASET_DIR = _APP_ROOT / "dataset"
if not _DATASET_DIR.exists():
    # Local dev: dataset/ lives at repo root, one level above backend/
    _DATASET_DIR = _APP_ROOT.parent / "dataset"
DATASET_PATH = _DATASET_DIR / "scenario_cashflow_problem.csv"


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
