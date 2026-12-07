"""Investigation API endpoints: run 5-agent investigation, history, and downloadable reports."""
import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.agents.graph import run_investigation
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.investigation import Investigation
from app.models.user import User
from app.schemas.investigation import (
    AgentReportOut,
    EvidenceItemOut,
    InvestigationOut,
    InvestigationRequest,
)

router = APIRouter(prefix="/api/investigations", tags=["Investigations"])


def _to_out(inv: Investigation) -> InvestigationOut:
    return InvestigationOut(
        id=inv.id,
        query=inv.query,
        provider=inv.provider,
        risk_level=inv.risk_level,
        executive_summary=inv.executive_summary,
        recommendations=json.loads(inv.recommendations_json or "[]"),
        metrics_snapshot=json.loads(inv.metrics_snapshot_json or "{}"),
        created_at=inv.created_at,
        agent_reports=[
            AgentReportOut(
                id=r.id,
                agent_name=r.agent_name,
                status=r.status,
                summary=r.summary,
                findings=json.loads(r.findings_json or "[]"),
            )
            for r in inv.agent_reports
        ],
        evidence_items=[EvidenceItemOut.model_validate(e) for e in inv.evidence_items],
    )


@router.post("", response_model=InvestigationOut)
def create_investigation(
    payload: InvestigationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    inv = run_investigation(db, current_user.id, payload.query)
    return _to_out(inv)


@router.get("", response_model=List[InvestigationOut])
def list_investigations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items = (
        db.query(Investigation)
        .filter(Investigation.user_id == current_user.id)
        .order_by(Investigation.created_at.desc())
        .all()
    )
    return [_to_out(i) for i in items]


@router.get("/{inv_id}/download")
def download_investigation_report(
    inv_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    inv = (
        db.query(Investigation)
        .filter(Investigation.id == inv_id, Investigation.user_id == current_user.id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    lines = [
        f"# FINBLACKBOX AI — Investigation Report #{inv.id}",
        f"**Query:** {inv.query}",
        f"**Risk Level:** {inv.risk_level}",
        f"**Provider:** {inv.provider}",
        f"**Created At:** {inv.created_at.isoformat()}",
        "",
        "## Executive Summary",
        inv.executive_summary,
        "",
        "## Agent Findings",
    ]
    for r in inv.agent_reports:
        lines.append(f"### {r.agent_name}")
        lines.append(r.summary)
        for f in json.loads(r.findings_json or "[]"):
            lines.append(f"- {f}")
        lines.append("")

    if inv.evidence_items:
        lines.append("## Evidence References")
        for e in inv.evidence_items:
            lines.append(f"- **Transaction #{e.transaction_id}** ({e.agent_name}): {e.note}")
        lines.append("")

    lines.append("## Recommendations")
    for rec in json.loads(inv.recommendations_json or "[]"):
        lines.append(f"- {rec}")

    md_content = "\n".join(lines)
    return Response(
        content=md_content,
        media_type="text/markdown",
        headers={"Content-Disposition": f'attachment; filename="investigation_{inv.id}.md"'},
    )
