"""Investigation and AI Agent schemas."""
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class InvestigationRequest(BaseModel):
    query: str = Field(min_length=3, max_length=1000)


class AgentReportOut(BaseModel):
    id: int
    agent_name: str
    status: str
    summary: str
    findings: List[str]

    model_config = {"from_attributes": True}


class EvidenceItemOut(BaseModel):
    id: int
    transaction_id: int
    agent_name: str
    note: str

    model_config = {"from_attributes": True}


class InvestigationOut(BaseModel):
    id: int
    query: str
    provider: str
    risk_level: str
    executive_summary: str
    recommendations: List[str]
    metrics_snapshot: Dict[str, Any]
    created_at: datetime
    agent_reports: List[AgentReportOut]
    evidence_items: List[EvidenceItemOut]
