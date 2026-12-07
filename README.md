# FINBLACKBOX AI — Intelligent Multi-Agent Financial Investigation & Cash Flow Analysis System

> *"Every transaction has a story. Find out where your money really went."*

FINBLACKBOX AI is a full-stack FinTech intelligence platform built with **React + TypeScript + Tailwind + Recharts**, **FastAPI + SQLAlchemy (PostgreSQL primary with SQLite dev fallback)**, **LangGraph 5-Agent Orchestration**, **Scikit-learn Anomaly Detection**, and **WebSocket Live Transaction Simulation**.

---

## Architecture

1. **Deterministic Financial Engine (`backend/app/services/financial_engine.py`)**
   - Uses `NUMERIC(14, 2)` / Python `Decimal` throughout — the LLM never performs critical accounting arithmetic.
   - Strictly separates **Accounting Profit** (`Revenue - Refunds - Operating Expenses`) from **Realized Net Cash Flow** (`Settled Cash Inflows - Settled Cash Outflows`).
   - Tracks `PENDING` customer invoices in **Pending Receivables** without inflating realized cash inflows, and isolates **Refunds** from operating expenses to prevent double-counting.
2. **LangGraph 5-Agent System (`backend/app/agents/graph.py`)**
   - `orchestrator_route`: Conditional routing activates only relevant analysts for the user's question.
   - `Revenue Analyst`, `Expense Analyst`, `Refund Investigator`, `Cash Flow Analyst`: Return structured JSON findings backed by deterministic metrics.
   - `Investigation Synthesizer`: Verifies every cited `transaction_id` against the database for the authenticated business and stores `Investigation`, `AgentReport`, and `InvestigationEvidence` rows.
   - Supports **Google Gemini** (`GEMINI_API_KEY`) and falls back cleanly to a clearly labelled **Demo/Mock Deterministic Provider** when no API key is configured.
3. **Anomaly Detection (`backend/app/services/anomaly_service.py`)**
   - Combines **Scikit-learn Isolation Forest**, category-level **Statistical Z-Scores**, and **Category Velocity Spike** checks.
4. **CSV / Excel Ingestion (`backend/app/services/upload_service.py`)**
   - Supports `.csv` and `.xlsx`, column alias detection + manual mapping, date/amount validation, duplicate detection (`external_id` & composite fingerprint), category normalization, and row-level import error reporting.

---

## Setup & Execution

### 1. Environment Variables
Copy `.env.example` to `.env` in `D:\AI Agent\`:
```env
DATABASE_URL=postgresql+psycopg2://postgres:your_password@localhost:5432/finblackbox
USE_SQLITE_FALLBACK=true
GEMINI_API_KEY=
```
If PostgreSQL is not running locally and `USE_SQLITE_FALLBACK=true`, the backend automatically initializes `finblackbox_dev.db` with identical SQLAlchemy tables.

### 2. Backend Setup & Run
```powershell
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8010
```
On first startup, the backend initializes tables and seeds a documented development demo account (`demo@finblackbox.ai` / `DemoPass123!`) loaded with the synthetic `scenario_cashflow_problem.csv` dataset.

### 3. Frontend Setup & Run
```powershell
cd frontend
npm install
npm run dev -- --port 5174
```
Open **`http://localhost:5174`** in your browser.

### 4. Generate Synthetic Datasets
```powershell
python dataset\generate_dataset.py
```
Outputs `finblackbox_5000_transactions.csv` plus `scenario_healthy.csv`, `scenario_cashflow_problem.csv`, and `scenario_refund_problem.csv`.

### 5. Run Automated Tests
```powershell
cd backend
python -m pytest -v
```

