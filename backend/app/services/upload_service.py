"""CSV and Excel ingestion service with alias detection, validation, and duplicate detection."""
import io
import json
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Any, Dict, List, Optional

import pandas as pd
from sqlalchemy.orm import Session

from app.models.transaction import Transaction
from app.services.seed_service import make_fingerprint

COLUMN_ALIASES: Dict[str, List[str]] = {
    "date": ["date", "tx_date", "transaction_date", "posted_at", "timestamp"],
    "description": ["description", "memo", "details", "narrative", "name"],
    "category": ["category", "cat", "expense_category", "department"],
    "amount": ["amount", "amt", "value", "total", "price"],
    "transaction_type": ["transaction_type", "type", "tx_type", "kind"],
    "status": ["status", "state", "settlement_status"],
    "external_id": ["external_id", "id", "tx_id", "transaction_id", "reference"],
    "vendor_or_customer": ["vendor_or_customer", "vendor", "customer", "merchant", "party"],
    "payment_method": ["payment_method", "method", "channel"],
}


def detect_column_mapping(columns: List[str]) -> Dict[str, Optional[str]]:
    lower_map = {c.strip().lower(): c for c in columns}
    mapping: Dict[str, Optional[str]] = {}
    for target, aliases in COLUMN_ALIASES.items():
        found = None
        for alias in aliases:
            if alias in lower_map:
                found = lower_map[alias]
                break
        mapping[target] = found
    return mapping


def _normalize_category(raw: str, tx_type: str) -> str:
    val = (raw or "").strip()
    if not val:
        return "Customer Refund" if tx_type == "REFUND" else "Uncategorized"
    return val.title()


def _parse_date(raw: Any) -> date:
    if isinstance(raw, datetime):
        return raw.date()
    if isinstance(raw, date):
        return raw
    s = str(raw).strip()
    for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%d/%m/%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(s[:10], fmt).date()
        except ValueError:
            continue
    return pd.to_datetime(s).date()


def process_upload_file(
    file_bytes: bytes,
    filename: str,
    user_id: int,
    db: Session,
    manual_mapping: Optional[Dict[str, str]] = None,
) -> Dict[str, Any]:
    ext = filename.lower().split(".")[-1]
    if ext == "csv":
        df = pd.read_csv(io.BytesIO(file_bytes))
    elif ext in ("xlsx", "xls"):
        df = pd.read_excel(io.BytesIO(file_bytes))
    else:
        raise ValueError("Unsupported file format. Please upload .csv or .xlsx.")

    if df.empty:
        return {"imported": 0, "duplicates_skipped": 0, "errors": [], "mapping": {}}

    detected = detect_column_mapping([str(c) for c in df.columns])
    if manual_mapping:
        for k, v in manual_mapping.items():
            if v:
                detected[k] = v

    existing_ext_ids = {
        r[0]
        for r in db.query(Transaction.external_id)
        .filter(Transaction.user_id == user_id, Transaction.external_id.isnot(None))
        .all()
    }
    existing_fps = {
        r[0]
        for r in db.query(Transaction.fingerprint)
        .filter(Transaction.user_id == user_id, Transaction.fingerprint.isnot(None))
        .all()
    }

    imported = 0
    duplicates_skipped = 0
    errors: List[Dict[str, Any]] = []
    to_insert: List[Transaction] = []

    for idx, row in df.iterrows():
        row_num = int(idx) + 2  # 1-indexed + header
        try:
            date_col = detected.get("date")
            amt_col = detected.get("amount")
            desc_col = detected.get("description")
            if not date_col or not amt_col or not desc_col:
                raise ValueError("Missing required column mapping (date, amount, description).")

            tx_date = _parse_date(row[date_col])
            raw_amt = str(row[amt_col]).replace("$", "").replace(",", "").strip()
            amt = Decimal(raw_amt)
            if amt == Decimal("0"):
                raise ValueError("Amount cannot be zero.")

            tx_type_col = detected.get("transaction_type")
            if tx_type_col and pd.notna(row.get(tx_type_col)):
                tx_type = str(row[tx_type_col]).strip().upper()
                if tx_type not in ("REVENUE", "EXPENSE", "REFUND"):
                    tx_type = "REVENUE" if amt > 0 else "EXPENSE"
            else:
                tx_type = "REVENUE" if amt > 0 else "EXPENSE"
            amt = abs(amt)

            desc = str(row[desc_col]).strip()
            if not desc or desc.lower() == "nan":
                raise ValueError("Description is empty.")

            cat_col = detected.get("category")
            cat = _normalize_category(
                str(row[cat_col]) if cat_col and pd.notna(row.get(cat_col)) else "",
                tx_type,
            )

            status_col = detected.get("status")
            status_val = "SETTLED"
            if status_col and pd.notna(row.get(status_col)):
                s_raw = str(row[status_col]).strip().upper()
                if s_raw in ("SETTLED", "PENDING"):
                    status_val = s_raw

            ext_col = detected.get("external_id")
            ext_id = (
                str(row[ext_col]).strip()
                if ext_col and pd.notna(row.get(ext_col))
                else None
            )

            fp = make_fingerprint(tx_date, amt, desc, tx_type)

            if (ext_id and ext_id in existing_ext_ids) or fp in existing_fps:
                duplicates_skipped += 1
                continue

            if ext_id:
                existing_ext_ids.add(ext_id)
            existing_fps.add(fp)

            party_col = detected.get("vendor_or_customer")
            party = (
                str(row[party_col]).strip()
                if party_col and pd.notna(row.get(party_col))
                else None
            )
            pm_col = detected.get("payment_method")
            pm = (
                str(row[pm_col]).strip()
                if pm_col and pd.notna(row.get(pm_col))
                else "Bank Transfer"
            )

            to_insert.append(
                Transaction(
                    user_id=user_id,
                    external_id=ext_id,
                    fingerprint=fp,
                    date=tx_date,
                    description=desc[:500],
                    category=cat[:100],
                    amount=amt,
                    transaction_type=tx_type,
                    status=status_val,
                    vendor_or_customer=party,
                    payment_method=pm,
                )
            )
            imported += 1
        except (ValueError, InvalidOperation, Exception) as exc:
            errors.append({"row": row_num, "error": str(exc)})

    if to_insert:
        db.bulk_save_objects(to_insert)
        db.commit()

    return {
        "imported": imported,
        "duplicates_skipped": duplicates_skipped,
        "errors": errors[:50],
        "total_errors": len(errors),
        "mapping": detected,
    }
