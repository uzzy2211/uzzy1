export interface User {
  id: number;
  email: string;
  full_name: string;
  business_name: string;
  is_demo: boolean;
  created_at: string;
}

export interface Transaction {
  id: number;
  external_id: string | null;
  date: string;
  description: string;
  category: string;
  amount: string;
  transaction_type: 'REVENUE' | 'EXPENSE' | 'REFUND';
  status: 'SETTLED' | 'PENDING';
  vendor_or_customer: string | null;
  payment_method: string | null;
  is_anomaly: boolean;
  anomaly_score: number | null;
  anomaly_reason: string | null;
  created_at: string;
}

export interface MonthlySeriesPoint {
  month: string;
  revenue: string;
  expenses: string;
  refunds: string;
  accounting_profit: string;
  realized_cash_flow: string;
}

export interface CategoryBreakdownPoint {
  category: string;
  amount: string;
  count: number;
}

export interface DashboardSummary {
  total_revenue: string;
  total_refunds: string;
  operating_expenses: string;
  accounting_profit: string;
  settled_cash_inflows: string;
  settled_cash_outflows: string;
  realized_net_cash_flow: string;
  pending_receivables: string;
  pending_payables: string;
  profit_vs_cash_gap: string;
  refund_rate_pct: string;
  transaction_count: number;
  anomaly_count: number;
  monthly_series: MonthlySeriesPoint[];
  expense_by_category: CategoryBreakdownPoint[];
  recent_transactions: Transaction[];
}

export interface AgentReport {
  id: number;
  agent_name: string;
  status: string;
  summary: string;
  findings: string[];
}

export interface EvidenceItem {
  id: number;
  transaction_id: number;
  agent_name: string;
  note: string;
}

export interface Investigation {
  id: number;
  query: string;
  provider: string;
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  executive_summary: string;
  recommendations: string[];
  metrics_snapshot: Record<string, unknown>;
  created_at: string;
  agent_reports: AgentReport[];
  evidence_items: EvidenceItem[];
}
