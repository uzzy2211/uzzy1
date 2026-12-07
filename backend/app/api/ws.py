"""WebSocket endpoint for live transaction simulation."""
import asyncio
import random
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from jose import JWTError, jwt

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.models.transaction import Transaction
from app.services.seed_service import make_fingerprint

router = APIRouter(tags=["WebSockets"])
settings = get_settings()

SIM_EVENTS = [
    ("SaaS Subscriptions", "Stripe subscription renewal - Acme Corp", "REVENUE", "SETTLED", 1250.00),
    ("Enterprise Licensing", "Annual license invoice - Globex Inc", "REVENUE", "PENDING", 4800.00),
    ("Cloud Infrastructure", "AWS compute cluster usage", "EXPENSE", "SETTLED", 640.00),
    ("Customer Refund", "Partial refund - Initech", "REFUND", "SETTLED", 320.00),
]


@router.websocket("/ws/transactions")
async def websocket_transactions(websocket: WebSocket, token: str = ""):
    await websocket.accept()
    user_id = None
    if token:
        try:
            payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
            user_id = int(payload.get("sub"))
        except (JWTError, TypeError, ValueError):
            await websocket.close(code=1008)
            return

    if not user_id:
        await websocket.close(code=1008)
        return

    try:
        while True:
            await asyncio.sleep(6)
            cat, desc, tx_type, status_val, base_amt = random.choice(SIM_EVENTS)
            amt = Decimal(str(round(base_amt * random.uniform(0.85, 1.25), 2)))
            today = date.today()

            db = SessionLocal()
            try:
                tx = Transaction(
                    user_id=user_id,
                    fingerprint=make_fingerprint(today, amt, desc, tx_type),
                    date=today,
                    description=desc,
                    category=cat,
                    amount=amt,
                    transaction_type=tx_type,
                    status=status_val,
                    payment_method="Live Stream",
                )
                db.add(tx)
                db.commit()
                db.refresh(tx)
                await websocket.send_json(
                    {
                        "event": "new_transaction",
                        "transaction": {
                            "id": tx.id,
                            "date": tx.date.isoformat(),
                            "description": tx.description,
                            "category": tx.category,
                            "amount": str(tx.amount),
                            "transaction_type": tx.transaction_type,
                            "status": tx.status,
                        },
                    }
                )
            finally:
                db.close()
    except WebSocketDisconnect:
        pass
