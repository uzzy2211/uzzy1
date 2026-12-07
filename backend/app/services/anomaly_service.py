"""Anomaly detection combining Isolation Forest, Z-score, category spikes, unusual refunds, and suspicious patterns."""
from collections import defaultdict
from datetime import date
from typing import Dict, List

import numpy as np
from sklearn.ensemble import IsolationForest
from sqlalchemy.orm import Session

from app.models.transaction import Transaction
from app.schemas.transaction import TransactionOut


def _safe_amount(tx: Transaction) -> float | None:
    try:
        val = float(tx.amount)
        if np.isnan(val) or np.isinf(val):
            return None
        return val
    except (TypeError, ValueError):
        return None


def _classify_severity(reasons: List[str], score: float) -> str:
    if len(reasons) >= 2 or score >= 0.15:
        return "HIGH"
    if score >= 0.05 or any("Z-score" in r or "refund" in r.lower() for r in reasons):
        return "MEDIUM"
    return "LOW"


def run_anomaly_detection(db: Session, user_id: int) -> Dict:
    txns: List[Transaction] = (
        db.query(Transaction)
        .filter(Transaction.user_id == user_id)
        .order_by(Transaction.date.asc())
        .all()
    )

    if len(txns) < 5:
        return {
            "scanned": len(txns),
            "flagged": 0,
            "anomalies": [],
            "details": [],
            "message": "Insufficient transaction history (minimum 5 records required).",
        }

    # Reset previous flags
    for tx in txns:
        tx.is_anomaly = False
        tx.anomaly_score = None
        tx.anomaly_reason = None

    valid_txns: List[tuple[Transaction, float]] = []
    invalid_txns: List[Transaction] = []
    for tx in txns:
        amt = _safe_amount(tx)
        if amt is None or amt <= 0:
            invalid_txns.append(tx)
        else:
            valid_txns.append((tx, amt))

    # 1. Category Z-score & Median stats
    cat_amounts: Dict[str, List[float]] = defaultdict(list)
    for tx, amt in valid_txns:
        cat_amounts[tx.category or "Uncategorized"].append(amt)

    cat_stats: Dict[str, tuple[float, float, float]] = {}
    for cat, vals in cat_amounts.items():
        arr = np.array(vals, dtype=float)
        mean = float(np.mean(arr))
        std = float(np.std(arr)) if len(arr) > 1 else 0.0
        median = float(np.median(arr))
        cat_stats[cat] = (mean, std, median)

    # 2. Duplicate / Suspicious pattern tracking (same date + amount + description)
    seen_keys: Dict[tuple, int] = defaultdict(int)
    for tx, amt in valid_txns:
        key = (tx.date, round(amt, 2), (tx.description or "").strip().lower())
        seen_keys[key] += 1

    # 3. Isolation Forest on valid transactions
    preds = []
    scores = []
    if len(valid_txns) >= 5:
        type_map = {"REVENUE": 0.0, "EXPENSE": 1.0, "REFUND": 2.0}
        features = np.array(
            [
                [
                    amt,
                    type_map.get((tx.transaction_type or "EXPENSE").upper(), 1.0),
                    1.0 if (tx.status or "").upper() == "PENDING" else 0.0,
                ]
                for tx, amt in valid_txns
            ],
            dtype=float,
        )
        iso = IsolationForest(contamination=0.05, random_state=42)
        preds = iso.fit_predict(features)
        scores = iso.decision_function(features)

    flagged: List[Transaction] = []
    details: List[Dict] = []
    today_str = date.today().isoformat()

    for tx in invalid_txns:
        tx.is_anomaly = True
        tx.anomaly_score = 1.0
        tx.anomaly_reason = "Suspicious transaction: missing or non-positive amount"
        flagged.append(tx)
        details.append(
            {
                "transaction_id": tx.id,
                "amount": str(tx.amount),
                "category": tx.category,
                "detection_method": "Suspicious Transaction",
                "risk_severity": "HIGH",
                "explanation": tx.anomaly_reason,
                "detection_date": today_str,
            }
        )

    for idx, (tx, amt) in enumerate(valid_txns):
        reasons: List[str] = []
        methods: List[str] = []
        cat = tx.category or "Uncategorized"
        mean, std, median = cat_stats.get(cat, (amt, 0.0, amt))

        # Method 1: Statistical Z-score
        if std > 0:
            z = (amt - mean) / std
            if z >= 2.5:
                reasons.append(f"Category Z-score spike ({z:.2f}σ above {cat} mean)")
                methods.append("Statistical Z-Score")

        # Method 2: Category spending spike (>= 3x median for expenses)
        if (tx.transaction_type or "").upper() == "EXPENSE" and median > 0 and amt >= median * 3.0:
            reasons.append(f"Category spending spike (${amt:.2f} vs ${median:.2f} median in {cat})")
            methods.append("Category Spike")

        # Method 3: Isolation Forest
        iso_score = float(-scores[idx]) if len(scores) > idx else 0.0
        if len(preds) > idx and preds[idx] == -1:
            reasons.append("Isolation Forest multivariate outlier")
            methods.append("Isolation Forest")

        # Method 4: Unusual refund detection
        if (tx.transaction_type or "").upper() == "REFUND" and amt > 1500:
            reasons.append(f"Unusual high-value refund (${amt:.2f})")
            methods.append("Unusual Refund")

        # Method 5: Suspicious duplicate transaction
        key = (tx.date, round(amt, 2), (tx.description or "").strip().lower())
        if seen_keys[key] > 1:
            reasons.append("Suspicious duplicate transaction (same date, amount, and description)")
            methods.append("Suspicious Duplicate")

        if reasons:
            tx.is_anomaly = True
            tx.anomaly_score = round(max(iso_score, 0.01), 4)
            tx.anomaly_reason = "; ".join(reasons)
            flagged.append(tx)
            details.append(
                {
                    "transaction_id": tx.id,
                    "amount": str(tx.amount),
                    "category": cat,
                    "detection_method": ", ".join(methods),
                    "risk_severity": _classify_severity(reasons, tx.anomaly_score),
                    "explanation": tx.anomaly_reason,
                    "detection_date": today_str,
                }
            )

    db.commit()
    return {
        "scanned": len(txns),
        "flagged": len(flagged),
        "anomalies": [TransactionOut.model_validate(t) for t in flagged],
        "details": details,
    }
