"""Transaction and Dashboard schemas."""
from datetime import date, datetime
from decimal import Decimal
from typing import List, Literal, Optional
from pydantic import BaseModel, Field

TransactionType = Literal["REVENUE", "EXPENSE", "REFUND"]
TransactionStatus = Literal["SETTLED", "PENDING"]


class TransactionCreate(BaseModel):
    date: date
    description: str = Field(min_length=1, max_length=500)
    category: str = Field(min_length=1, max_length=100)
    amount: Decimal = Field(gt=Decimal("0.00"))
    transaction_type: TransactionType
    status: TransactionStatus = "SETTLED"
    vendor_or_customer: Optional[str] = None
    payment_method: Optional[str] = "Bank Transfer"
    external_id: Optional[str] = None


class TransactionUpdate(BaseModel):
    date: Optional[date] = None
    description: Optional[str] = Field(default=None, min_length=1, max_length=500)
    category: Optional[str] = Field(default=None, min_length=1, max_length=100)
    amount: Optional[Decimal] = Field(default=None, gt=Decimal("0.00"))
    transaction_type: Optional[TransactionType] = None
    status: Optional[TransactionStatus] = None
    vendor_or_customer: Optional[str] = None
    payment_method: Optional[str] = None


class TransactionOut(BaseModel):
    id: int
    external_id: Optional[str]
    date: date
    description: str
    category: str
    amount: Decimal
    transaction_type: str
    status: str
    vendor_or_customer: Optional[str]
    payment_method: Optional[str]
    is_anomaly: bool
    anomaly_score: Optional[float]
    anomaly_reason: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class TransactionListResponse(BaseModel):
    items: List[TransactionOut]
    total: int
    page: int
    page_size: int


class MonthlySeriesPoint(BaseModel):
    month: str
    revenue: Decimal
    expenses: Decimal
    refunds: Decimal
    accounting_profit: Decimal
    realized_cash_flow: Decimal


class CategoryBreakdownPoint(BaseModel):
    category: str
    amount: Decimal
    count: int


class DashboardSummary(BaseModel):
    total_revenue: Decimal
    total_refunds: Decimal
    operating_expenses: Decimal
    accounting_profit: Decimal
    settled_cash_inflows: Decimal
    settled_cash_outflows: Decimal
    realized_net_cash_flow: Decimal
    pending_receivables: Decimal
    pending_payables: Decimal
    profit_vs_cash_gap: Decimal
    refund_rate_pct: Decimal
    transaction_count: int
    anomaly_count: int
    monthly_series: List[MonthlySeriesPoint]
    expense_by_category: List[CategoryBreakdownPoint]
    recent_transactions: List[TransactionOut]
