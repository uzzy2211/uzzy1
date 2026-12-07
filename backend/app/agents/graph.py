"""LangGraph 5-Agent Financial Investigation System.

Agents:
  1. Orchestrator Agent (conditional routing)
  2. Revenue Analyst Agent
  3. Expense Analyst Agent
  4. Refund Investigator Agent
  5. Cash Flow Analyst Agent
  6. Investigation Synthesizer (verifies cited transaction_ids & persists reports)
"""
import json
import operator
from typing import Annotated, Any, Dict, List, TypedDict

from langgraph.graph import END, StateGraph
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.investigation import AgentReport, Investigation, InvestigationEvidence
from app.models.transaction import Transaction
from app.services.financial_engine import compute_dashboard_summary

settings = get_settings()


class InvestigationState(TypedDict):
    query: str
    user_id: int
    active_agents: List[str]
    metrics: Dict[str, Any]
    transactions_by_id: Dict[int, Dict[str, Any]]
    agent_outputs: Annotated[List[Dict[str, Any]], operator.add]
    executive_summary: str
    risk_level: str
    recommendations: List[str]
    provider: str


def _orchestrator_node(state: InvestigationState) -> Dict[str, Any]:
    q = state["query"].lower()
    if any(k in q for k in ("why", "gap", "overall", "comprehensive", "full")):
        return {"active_agents": ["revenue", "expense", "refund", "cashflow"]}

    agents = []
    if any(k in q for k in ("revenue", "sales", "invoice", "receivable", "income")):
        agents.append("revenue")
    if any(k in q for k in ("expense", "spend", "cost", "spike", "anomaly", "vendor")):
        agents.append("expense")
    if any(k in q for k in ("refund", "chargeback", "return")):
        agents.append("refund")
    if any(k in q for k in ("cash", "profit", "liquidity", "flow")):
        agents.append("cashflow")

    if not agents:
        agents = ["revenue", "expense", "refund", "cashflow"]

    return {"active_agents": agents}


def _revenue_analyst(state: InvestigationState) -> Dict[str, Any]:
    if "revenue" not in state["active_agents"]:
        return {"agent_outputs": []}

    txns = [t for t in state["transactions_by_id"].values() if t["transaction_type"] == "REVENUE"]
    pending = [t for t in txns if t["status"] == "PENDING"]
    top_pending = sorted(pending, key=lambda x: x["amount"], reverse=True)[:3]

    findings = [
        f"Analyzed {len(txns)} revenue records totaling ${state['metrics']['total_revenue']}.",
        f"Identified {len(pending)} PENDING customer invoices totaling ${state['metrics']['pending_receivables']} not yet realized in cash.",
    ]
    evidence = [
        {"transaction_id": t["id"], "note": f"Pending invoice ${t['amount']:.2f} ({t['description']})"}
        for t in top_pending
    ]
    return {
        "agent_outputs": [
            {
                "agent_name": "Revenue Analyst",
                "summary": f"Revenue stands at ${state['metrics']['total_revenue']} with ${state['metrics']['pending_receivables']} locked in pending receivables.",
                "findings": findings,
                "evidence": evidence,
            }
        ]
    }


def _expense_analyst(state: InvestigationState) -> Dict[str, Any]:
    if "expense" not in state["active_agents"]:
        return {"agent_outputs": []}

    txns = [t for t in state["transactions_by_id"].values() if t["transaction_type"] == "EXPENSE"]
    anomalies = [t for t in txns if t["is_anomaly"]]
    top_exp = sorted(txns, key=lambda x: x["amount"], reverse=True)[:3]

    findings = [
        f"Operating expenses total ${state['metrics']['operating_expenses']} across {len(txns)} records.",
        f"Detected {len(anomalies)} anomalous expense transactions.",
    ]
    evidence = [
        {
            "transaction_id": t["id"],
            "note": f"Expense ${t['amount']:.2f} in {t['category']}" + (" [ANOMALY]" if t["is_anomaly"] else ""),
        }
        for t in (anomalies[:3] if anomalies else top_exp)
    ]
    return {
        "agent_outputs": [
            {
                "agent_name": "Expense Analyst",
                "summary": f"Operating expenses are ${state['metrics']['operating_expenses']} with {len(anomalies)} flagged anomalies.",
                "findings": findings,
                "evidence": evidence,
            }
        ]
    }


def _refund_investigator(state: InvestigationState) -> Dict[str, Any]:
    if "refund" not in state["active_agents"]:
        return {"agent_outputs": []}

    txns = [t for t in state["transactions_by_id"].values() if t["transaction_type"] == "REFUND"]
    top_ref = sorted(txns, key=lambda x: x["amount"], reverse=True)[:3]

    findings = [
        f"Isolated {len(txns)} refund transactions totaling ${state['metrics']['total_refunds']} ({state['metrics']['refund_rate_pct']}% of revenue).",
        "Refunds are excluded from operating expenses to prevent double-counting.",
    ]
    evidence = [
        {"transaction_id": t["id"], "note": f"Refund ${t['amount']:.2f} ({t['description']})"}
        for t in top_ref
    ]
    return {
        "agent_outputs": [
            {
                "agent_name": "Refund Investigator",
                "summary": f"Refund volume is ${state['metrics']['total_refunds']} ({state['metrics']['refund_rate_pct']}% refund rate).",
                "findings": findings,
                "evidence": evidence,
            }
        ]
    }


def _cash_flow_analyst(state: InvestigationState) -> Dict[str, Any]:
    if "cashflow" not in state["active_agents"]:
        return {"agent_outputs": []}

    m = state["metrics"]
    findings = [
        f"Accounting Profit: ${m['accounting_profit']} vs Realized Net Cash Flow: ${m['realized_net_cash_flow']}.",
        f"Profit-to-Cash Gap is ${m['profit_vs_cash_gap']}, primarily driven by ${m['pending_receivables']} in pending receivables.",
    ]
    return {
        "agent_outputs": [
            {
                "agent_name": "Cash Flow Analyst",
                "summary": f"Realized net cash flow is ${m['realized_net_cash_flow']} against accounting profit of ${m['accounting_profit']}.",
                "findings": findings,
                "evidence": [],
            }
        ]
    }


def _synthesizer_node(state: InvestigationState) -> Dict[str, Any]:
    m = state["metrics"]
    gap = float(m["profit_vs_cash_gap"])
    anomalies = int(m["anomaly_count"])
    refund_rate = float(m["refund_rate_pct"])

    risk = "LOW"
    if anomalies >= 3 or refund_rate > 12 or gap > 50000:
        risk = "HIGH"
    elif anomalies >= 1 or refund_rate > 5 or gap > 15000:
        risk = "MEDIUM"
    if float(m["realized_net_cash_flow"]) < 0 and anomalies >= 3:
        risk = "CRITICAL"

    recommendations = [
        "Accelerate collection on PENDING customer invoices to close the profit-to-cash gap.",
        "Audit all Isolation Forest & Z-score flagged expense anomalies with department owners.",
        "Monitor refund rate weekly and verify high-value refund approvals.",
    ]

    provider = "deterministic-mock"
    summary_text = (
        f"Investigation completed using deterministic financial metrics. "
        f"Accounting Profit is ${m['accounting_profit']}, while Realized Net Cash Flow is ${m['realized_net_cash_flow']} "
        f"(gap: ${m['profit_vs_cash_gap']}). {m['anomaly_count']} anomalies were flagged across {m['transaction_count']} records."
    )

    if settings.GEMINI_API_KEY:
        try:
            import google.generativeai as genai

            genai.configure(api_key=settings.GEMINI_API_KEY)
            model = genai.GenerativeModel(settings.GEMINI_MODEL)
            prompt = (
                f"You are the Investigation Synthesizer for FINBLACKBOX AI. "
                f"User query: {state['query']}\n"
                f"Deterministic metrics: {json.dumps(m)}\n"
                f"Agent reports: {json.dumps(state['agent_outputs'])}\n"
                f"Write a concise 3-sentence executive summary citing only the provided numbers."
            )
            resp = model.generate_content(prompt)
            if resp and resp.text:
                summary_text = resp.text.strip()
                provider = f"gemini:{settings.GEMINI_MODEL}"
        except Exception:
            pass

    return {
        "executive_summary": summary_text,
        "risk_level": risk,
        "recommendations": recommendations,
        "provider": provider,
    }


def _build_graph():
    workflow = StateGraph(InvestigationState)
    workflow.add_node("orchestrator", _orchestrator_node)
    workflow.add_node("revenue_analyst", _revenue_analyst)
    workflow.add_node("expense_analyst", _expense_analyst)
    workflow.add_node("refund_investigator", _refund_investigator)
    workflow.add_node("cash_flow_analyst", _cash_flow_analyst)
    workflow.add_node("synthesizer", _synthesizer_node)

    workflow.set_entry_point("orchestrator")
    workflow.add_edge("orchestrator", "revenue_analyst")
    workflow.add_edge("revenue_analyst", "expense_analyst")
    workflow.add_edge("expense_analyst", "refund_investigator")
    workflow.add_edge("refund_investigator", "cash_flow_analyst")
    workflow.add_edge("cash_flow_analyst", "synthesizer")
    workflow.add_edge("synthesizer", END)
    return workflow.compile()


_COMPILED_GRAPH = _build_graph()


def run_investigation(db: Session, user_id: int, query: str) -> Investigation:
    summary = compute_dashboard_summary(db, user_id)
    metrics = {
        "total_revenue": str(summary.total_revenue),
        "total_refunds": str(summary.total_refunds),
        "operating_expenses": str(summary.operating_expenses),
        "accounting_profit": str(summary.accounting_profit),
        "realized_net_cash_flow": str(summary.realized_net_cash_flow),
        "pending_receivables": str(summary.pending_receivables),
        "profit_vs_cash_gap": str(summary.profit_vs_cash_gap),
        "refund_rate_pct": str(summary.refund_rate_pct),
        "transaction_count": summary.transaction_count,
        "anomaly_count": summary.anomaly_count,
    }

    txns = db.query(Transaction).filter(Transaction.user_id == user_id).all()
    tx_map = {
        t.id: {
            "id": t.id,
            "date": t.date.isoformat(),
            "description": t.description,
            "category": t.category,
            "amount": float(t.amount),
            "transaction_type": t.transaction_type.upper(),
            "status": t.status.upper(),
            "is_anomaly": t.is_anomaly,
        }
        for t in txns
    }

    result = _COMPILED_GRAPH.invoke(
        {
            "query": query,
            "user_id": user_id,
            "active_agents": [],
            "metrics": metrics,
            "transactions_by_id": tx_map,
            "agent_outputs": [],
            "executive_summary": "",
            "risk_level": "MEDIUM",
            "recommendations": [],
            "provider": "deterministic-mock",
        }
    )

    inv = Investigation(
        user_id=user_id,
        query=query,
        provider=result["provider"],
        risk_level=result["risk_level"],
        executive_summary=result["executive_summary"],
        recommendations_json=json.dumps(result["recommendations"]),
        metrics_snapshot_json=json.dumps(metrics),
    )
    db.add(inv)
    db.commit()
    db.refresh(inv)

    for rep in result["agent_outputs"]:
        db.add(
            AgentReport(
                investigation_id=inv.id,
                agent_name=rep["agent_name"],
                status="COMPLETED",
                summary=rep["summary"],
                findings_json=json.dumps(rep["findings"]),
            )
        )
        for ev in rep.get("evidence", []):
            tx_id = ev.get("transaction_id")
            if tx_id in tx_map:
                db.add(
                    InvestigationEvidence(
                        investigation_id=inv.id,
                        transaction_id=tx_id,
                        agent_name=rep["agent_name"],
                        note=ev["note"],
                    )
                )

    db.commit()
    db.refresh(inv)
    return inv
