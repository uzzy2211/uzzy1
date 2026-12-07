"""Anomaly detection API endpoints."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.transaction import TransactionOut
from app.services.anomaly_service import run_anomaly_detection

router = APIRouter(prefix="/api/anomalies", tags=["Anomalies"])


@router.get("")
def list_anomalies(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items = (
        db.query(Transaction)
        .filter(Transaction.user_id == current_user.id, Transaction.is_anomaly.is_(True))
        .order_by(Transaction.anomaly_score.desc(), Transaction.date.desc())
        .all()
    )
    return {"count": len(items), "anomalies": [TransactionOut.model_validate(t) for t in items]}


@router.post("/scan")
def scan_anomalies(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return run_anomaly_detection(db, current_user.id)
