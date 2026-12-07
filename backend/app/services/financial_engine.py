"""Deterministic financial calculation engine using Python Decimal.

Never uses an LLM for accounting arithmetic.
Strictly separates:
  - Accounting Profit = Revenue - Refunds - Operating Expenses
  - Realized Net Cash Flow = Settled Cash Inflows - Settled Cash Outflows
  - Pending Receivables = PENDING REVENUE (not counted as realized cash)
  - Refunds are isolated from Operating Expenses to prevent double-counting.
"""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List

from sqlalchemy.orm import Session

from app.models.transaction import Transaction
from app.schemas.transaction import (
    CategoryBreakdownPoint,
    DashboardSummary,
    MonthlySeriesPoint,
    TransactionOut,
)

ZERO = Decimal("0.00")


def _q(val: Decimal) -> Decimal:
    return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def compute_dashboard_summary(db: Session, user_id: int) -> DashboardSummary:
    txns: List[Transaction] = (
        db.query(Transaction)
        .filter(Transaction.user_id == user_id)
        .order_by(Transaction.date.desc(), Transaction.id.desc())
        .all()
    )

    total_revenue = ZERO
    total_refunds = ZERO
    operating_expenses = ZERO
    settled_inflows = ZERO
    settled_outflows = ZERO
    pending_receivables = ZERO
    pending_payables = ZERO
    anomaly_count = 0

    monthly: Dict[str, Dict[str, Decimal]] = defaultdict(
        lambda: {
            "revenue": ZERO,
            "expenses": ZERO,
            "refunds": ZERO,
            "settled_in": ZERO,
            "settled_out": ZERO,
        }
    )
    expense_cats: Dict[str, Dict[str, Decimal | int]] = defaultdict(
        lambda: {"amount": ZERO, "count": 0}
    )

    for tx in txns:
        amt = Decimal(str(tx.amount))
        month_key = tx.date.strftime("%Y-%m")
        tx_type = tx.transaction_type.upper()
        tx_status = tx.status.upper()

        if tx.is_anomaly:
            anomaly_count += 1

        if tx_type == "REVENUE":
            total_revenue += amt
            monthly[month_key]["revenue"] += amt
            if tx_status == "SETTLED":
                settled_inflows += amt
                monthly[month_key]["settled_in"] += amt
            else:
                pending_receivables += amt

        elif tx_type == "EXPENSE":
            operating_expenses += amt
            monthly[month_key]["expenses"] += amt
            expense_cats[tx.category]["amount"] = Decimal(expense_cats[tx.category]["amount"]) + amt
            expense_cats[tx.category]["count"] = int(expense_cats[tx.category]["count"]) + 1
            if tx_status == "SETTLED":
                settled_outflows += amt
                monthly[month_key]["settled_out"] += amt
            else:
                pending_payables += amt

        elif tx_type == "REFUND":
            total_refunds += amt
            monthly[month_key]["refunds"] += amt
            if tx_status == "SETTLED":
                settled_outflows += amt
                monthly[month_key]["settled_out"] += amt

    accounting_profit = total_revenue - total_refunds - operating_expenses
    realized_net_cash_flow = settled_inflows - settled_outflows
    profit_vs_cash_gap = accounting_profit - realized_net_cash_flow

    refund_rate_pct = (
        _q((total_refunds / total_revenue) * Decimal("100"))
        if total_revenue > ZERO
        else ZERO
    )

    monthly_series = []
    for month_key in sorted(monthly.keys()):
        m = monthly[month_key]
        m_profit = m["revenue"] - m["refunds"] - m["expenses"]
        m_cash = m["settled_in"] - m["settled_out"]
        monthly_series.append(
            MonthlySeriesPoint(
                month=month_key,
                revenue=_q(m["revenue"]),
                expenses=_q(m["expenses"]),
                refunds=_q(m["refunds"]),
                accounting_profit=_q(m_profit),
                realized_cash_flow=_q(m_cash),
            )
        )

    expense_by_category = sorted(
        [
            CategoryBreakdownPoint(
                category=cat,
                amount=_q(Decimal(data["amount"])),
                count=int(data["count"]),
            )
            for cat, data in expense_cats.items()
        ],
        key=lambda x: x.amount,
        reverse=True,
    )

    recent_transactions = [TransactionOut.model_validate(t) for t in txns[:12]]

    return DashboardSummary(
        total_revenue=_q(total_revenue),
        total_refunds=_q(total_refunds),
        operating_expenses=_q(operating_expenses),
        accounting_profit=_q(accounting_profit),
        settled_cash_inflows=_q(settled_inflows),
        settled_cash_outflows=_q(settled_outflows),
        realized_net_cash_flow=_q(realized_net_cash_flow),
        pending_receivables=_q(pending_receivables),
        pending_payables=_q(pending_payables),
        profit_vs_cash_gap=_q(profit_vs_cash_gap),
        refund_rate_pct=refund_rate_pct,
        transaction_count=len(txns),
        anomaly_count=anomaly_count,
        monthly_series=monthly_series,
        expense_by_category=expense_by_category,
        recent_transactions=recent_transactions,
    )
