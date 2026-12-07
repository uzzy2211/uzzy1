import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  FileSpreadsheet,
  Plus,
  FileText,
  TrendingUp,
  RefreshCw,
  ChevronRight,
  Wallet,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { DashboardSummary } from '../types';
import { Tab } from '../App';

interface DashboardViewProps {
  summary: DashboardSummary | null;
  loading: boolean;
  onRefresh: () => void;
  onNavigate: (tab: Tab) => void;
}

const fmt = (val: string | number | undefined) => {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(num);
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  summary,
  loading,
  onRefresh,
  onNavigate,
}) => {
  if (!summary && loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse">
        <div className="lg:col-span-2 h-64 rounded-3xl navy-gradient-card opacity-60" />
        <div className="h-64 rounded-3xl glass-surface opacity-60" />
      </div>
    );
  }

  const series = summary?.monthly_series || [];
  const latest = series[series.length - 1];
  const prev = series[series.length - 2];
  const latestCash = Number(latest?.realized_cash_flow || 0);
  const prevCash = Number(prev?.realized_cash_flow || 0);
  const pctChange =
    prevCash !== 0 ? (((latestCash - prevCash) / Math.abs(prevCash)) * 100).toFixed(1) : '0.0';
  const isPositive = Number(pctChange) >= 0;

  const chartData = series.map((pt) => ({
    month: pt.month,
    Profit: Number(pt.accounting_profit),
    CashFlow: Number(pt.realized_cash_flow),
  }));

  const quickActions: { label: string; icon: React.ElementType; tab: Tab; accent: string }[] = [
    { label: 'Add Transaction', icon: Plus, tab: 'transactions', accent: 'bg-[#265196] text-white' },
    { label: 'Import CSV/Excel', icon: FileSpreadsheet, tab: 'reports', accent: 'bg-white/10 text-white' },
    { label: 'Log Expense', icon: ArrowUpRight, tab: 'transactions', accent: 'bg-white/10 text-white' },
    { label: 'View Reports', icon: FileText, tab: 'reports', accent: 'bg-white/10 text-white' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Row: Balance Card + Quick Actions & Gap Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Financial Balance Card */}
        <div className="lg:col-span-2 navy-gradient-card rounded-[2rem] p-6 sm:p-8 relative overflow-hidden">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-medium uppercase tracking-wider text-sky-200/80">
                Realized Net Cash Flow
              </span>
              <div className="flex items-baseline gap-3 mt-1">
                <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
                  {fmt(summary?.realized_net_cash_flow)}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                    isPositive
                      ? 'bg-emerald-400/20 text-emerald-200'
                      : 'bg-rose-400/20 text-rose-200'
                  }`}
                >
                  <TrendingUp className="w-3 h-3" />
                  {isPositive ? '+' : ''}
                  {pctChange}% MoM
                </span>
              </div>
            </div>

            <button
              onClick={onRefresh}
              className="p-2.5 rounded-2xl glass-surface text-white hover:bg-white/15 transition"
              title="Refresh financial metrics"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* 3 Key Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-[11px] text-sky-200/75 font-medium">Total Revenue</div>
              <div className="text-lg font-bold text-white mt-1">{fmt(summary?.total_revenue)}</div>
            </div>
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-[11px] text-sky-200/75 font-medium">Accounting Profit</div>
              <div className="text-lg font-bold text-white mt-1">
                {fmt(summary?.accounting_profit)}
              </div>
            </div>
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-[11px] text-sky-200/75 font-medium">Pending Receivables</div>
              <div className="text-lg font-bold text-amber-200 mt-1">
                {fmt(summary?.pending_receivables)}
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions + Profit vs Cash Gap */}
        <div className="flex flex-col gap-4">
          <div className="glass-surface rounded-[2rem] p-5">
            <div className="text-xs font-semibold text-[#A3A5A8] uppercase tracking-wider mb-3">
              Quick Actions
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {quickActions.map((qa) => {
                const Icon = qa.icon;
                return (
                  <button
                    key={qa.label}
                    onClick={() => onNavigate(qa.tab)}
                    className="flex flex-col items-start gap-2 p-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 transition text-left"
                  >
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${qa.accent}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-medium text-white">{qa.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="soft-panel p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-[#3D4254]">Profit vs Cash Gap</div>
              <div className="text-xl font-bold text-[#060A1C] mt-0.5">
                {fmt(summary?.profit_vs_cash_gap)}
              </div>
              <div className="text-[11px] text-[#3D4254]/80 mt-0.5">
                Refund rate: {summary?.refund_rate_pct || '0.00'}%
              </div>
            </div>
            <button
              onClick={() => onNavigate('investigations')}
              className="px-3.5 py-2 rounded-2xl bg-[#061E57] text-white text-xs font-semibold hover:bg-[#265196] transition flex items-center gap-1"
            >
              <span>Investigate</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: Cash Flow Chart + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Cash Flow vs Profit Chart */}
        <div className="lg:col-span-2 white-panel p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#060A1C]">Cash Flow vs Profit</h3>
              <p className="text-xs text-[#3D4254]">Monthly realized cash vs accounting profit</p>
            </div>
            <Wallet className="w-5 h-5 text-[#265196]" />
          </div>
          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="cashGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#265196" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#265196" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#061E57" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#061E57" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#3D4254' }} />
                <YAxis tick={{ fontSize: 11, fill: '#3D4254' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="CashFlow"
                  stroke="#265196"
                  strokeWidth={2.5}
                  fill="url(#cashGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="Profit"
                  stroke="#061E57"
                  strokeWidth={2}
                  fill="url(#profitGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="lg:col-span-3 white-panel p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#060A1C]">Recent Transactions</h3>
              <p className="text-xs text-[#3D4254]">Latest ledger activity</p>
            </div>
            <button
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-[#265196] hover:underline flex items-center gap-1"
            >
              <span>View all</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-gray-100">
            {(summary?.recent_transactions || []).slice(0, 6).map((tx) => {
              const isRev = tx.transaction_type === 'REVENUE';
              return (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        isRev
                          ? 'bg-emerald-50 text-emerald-600'
                          : tx.transaction_type === 'REFUND'
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-[#F2F2F3] text-[#061E57]'
                      }`}
                    >
                      {isRev ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#060A1C] truncate flex items-center gap-1.5">
                        <span>{tx.vendor_or_customer || tx.description}</span>
                        {tx.is_anomaly && (
                          <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-[#3D4254]">
                        {tx.category} · {tx.date}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-bold ${
                        isRev ? 'text-emerald-600' : 'text-[#060A1C]'
                      }`}
                    >
                      {isRev ? '+' : '-'}
                      {fmt(tx.amount)}
                    </div>
                    <span
                      className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        tx.status === 'SETTLED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {tx.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
