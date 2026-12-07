"""Unit tests for the deterministic financial calculation engine."""
from datetime import date
from decimal import Decimal
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.transaction import Transaction
from app.models.user import User
from app.services.financial_engine import compute_dashboard_summary


def test_accounting_profit_vs_realized_cash_flow():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine)
    db = Session()

    user = User(
        email="test@example.com",
        full_name="Test User",
        business_name="Test Corp",
        hashed_password="hash",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    txns = [
        # Settled revenue: 1000.00
        Transaction(
            user_id=user.id,
            date=date(2026, 1, 10),
            description="Settled invoice",
            category="SaaS Subscriptions",
            amount=Decimal("1000.00"),
            transaction_type="REVENUE",
            status="SETTLED",
        ),
        # Pending revenue: 500.00 (counts toward accounting revenue & pending receivables, NOT realized cash)
        Transaction(
            user_id=user.id,
            date=date(2026, 1, 12),
            description="Pending invoice",
            category="Enterprise Licensing",
            amount=Decimal("500.00"),
            transaction_type="REVENUE",
            status="PENDING",
        ),
        # Settled operating expense: 300.00
        Transaction(
            user_id=user.id,
            date=date(2026, 1, 15),
            description="Cloud bill",
            category="Cloud Infrastructure",
            amount=Decimal("300.00"),
            transaction_type="EXPENSE",
            status="SETTLED",
        ),
        # Settled refund: 100.00 (isolated from operating expenses)
        Transaction(
            user_id=user.id,
            date=date(2026, 1, 18),
            description="Customer refund",
            category="Customer Refund",
            amount=Decimal("100.00"),
            transaction_type="REFUND",
            status="SETTLED",
        ),
    ]
    db.add_all(txns)
    db.commit()

    summary = compute_dashboard_summary(db, user.id)

    assert summary.total_revenue == Decimal("1500.00")
    assert summary.total_refunds == Decimal("100.00")
    assert summary.operating_expenses == Decimal("300.00")
    # Accounting Profit = 1500 - 100 - 300 = 1100.00
    assert summary.accounting_profit == Decimal("1100.00")
    # Realized Net Cash Flow = 1000 - (300 + 100) = 600.00
    assert summary.realized_net_cash_flow == Decimal("600.00")
    assert summary.pending_receivables == Decimal("500.00")
    assert summary.profit_vs_cash_gap == Decimal("500.00")
    db.close()
