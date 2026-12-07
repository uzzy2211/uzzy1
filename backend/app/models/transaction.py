"""Transaction model using NUMERIC(14, 2) for exact financial precision."""
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship

from app.core.database import Base


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    external_id = Column(String(128), nullable=True, index=True)
    fingerprint = Column(String(64), nullable=True, index=True)
    date = Column(Date, nullable=False, index=True)
    description = Column(String(500), nullable=False)
    category = Column(String(100), nullable=False, index=True)
    amount = Column(Numeric(14, 2), nullable=False)
    transaction_type = Column(String(20), nullable=False, index=True)  # REVENUE, EXPENSE, REFUND
    status = Column(String(20), nullable=False, default="SETTLED", index=True)  # SETTLED, PENDING
    vendor_or_customer = Column(String(255), nullable=True)
    payment_method = Column(String(64), nullable=True, default="Bank Transfer")
    is_anomaly = Column(Boolean, default=False, nullable=False)
    anomaly_score = Column(Float, nullable=True)
    anomaly_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    user = relationship("User", back_populates="transactions")
