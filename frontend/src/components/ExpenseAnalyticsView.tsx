import React from 'react';
import { RefreshCw, PieChart as PieIcon } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { DashboardSummary } from '../types';

interface ExpenseAnalyticsViewProps {
  summary: DashboardSummary | null;
  onRefresh: () => void;
}

const fmt = (v: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(v);

export const ExpenseAnalyticsView: React.FC<ExpenseAnalyticsViewProps> = ({
  summary,
  onRefresh,
}) => {
  const expenses = Number(summary?.operating_expenses || 0);
  const refunds = Number(summary?.total_refunds || 0);
  const revenue = Number(summary?.total_revenue || 0);
  const pending = Number(summary?.pending_receivables || 0);
  const totalVolume = Math.max(expenses + refunds + revenue + pending, 1);

  const categories = summary?.expense_by_category || [];
  const totalExpCat = Math.max(
    categories.reduce((acc, c) => acc + Number(c.amount), 0),
    1
  );

  // Build bubble items: top 4 expense categories + Refunds + Pending Receivables
  const bubbles = [
    ...categories.slice(0, 4).map((c) => ({
      label: c.category,
      amount: Number(c.amount),
      pct: ((Number(c.amount) / totalExpCat) * 100).toFixed(1),
      size: Math.max(115, Math.min(200, 100 + (Number(c.amount) / totalExpCat) * 180)),
    })),
    {
      label: 'Refunds',
      amount: refunds,
      pct: ((refunds / totalVolume) * 100).toFixed(1),
      size: 130,
    },
    {
      label: 'Pending Receivables',
      amount: pending,
      pct: ((pending / totalVolume) * 100).toFixed(1),
      size: 145,
    },
  ];

  const monthlyBarData = (summary?.monthly_series || []).map((m) => ({
    month: m.month,
    Revenue: Number(m.revenue),
    Expenses: Number(m.expenses),
    Refunds: Number(m.refunds),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Expense & Cash Analytics</h2>
          <p className="text-sm text-[#A3A5A8]">
            Circular category distribution, refunds, and pending receivables
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="px-4 py-2.5 rounded-2xl glass-surface text-xs font-semibold text-white hover:bg-white/15 transition flex items-center gap-2"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Analytics</span>
        </button>
      </div>

      {/* Top 4 Summary Pills */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="navy-gradient-card rounded-3xl p-5">
          <div className="text-xs text-sky-200/80">Operating Expenses</div>
          <div className="text-2xl font-bold text-white mt-1">{fmt(expenses)}</div>
        </div>
        <div className="glass-surface rounded-3xl p-5">
          <div className="text-xs text-[#A3A5A8]">Total Refunds</div>
          <div className="text-2xl font-bold text-amber-300 mt-1">{fmt(refunds)}</div>
        </div>
        <div className="glass-surface rounded-3xl p-5">
          <div className="text-xs text-[#A3A5A8]">Total Revenue</div>
          <div className="text-2xl font-bold text-emerald-300 mt-1">{fmt(revenue)}</div>
        </div>
        <div className="glass-surface rounded-3xl p-5">
          <div className="text-xs text-[#A3A5A8]">Pending Receivables</div>
          <div className="text-2xl font-bold text-sky-300 mt-1">{fmt(pending)}</div>
        </div>
      </div>

      {/* Circular Bubble Visualization + Monthly Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="navy-gradient-card rounded-[2rem] p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-white">Spending & Cash Bubbles</h3>
              <p className="text-xs text-sky-200/75">Proportional category & receivable clusters</p>
            </div>
            <PieIcon className="w-5 h-5 text-sky-300" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 py-4">
            {bubbles.map((b, idx) => (
              <div
                key={`${b.label}-${idx}`}
                style={{ width: `${b.size}px`, height: `${b.size}px` }}
                className="bubble-gradient rounded-full flex flex-col items-center justify-center text-center p-3 transition-transform duration-300 hover:scale-105 cursor-default border border-white/20"
              >
                <span className="text-[11px] font-medium text-sky-100/90 leading-tight line-clamp-2">
                  {b.label}
                </span>
                <span className="text-base font-bold text-white mt-1">{b.pct}%</span>
                <span className="text-[11px] text-sky-200/80">{fmt(b.amount)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="white-panel p-6 sm:p-8 flex flex-col">
          <div className="mb-4">
            <h3 className="text-base font-bold text-[#060A1C]">Monthly Revenue vs Expenses</h3>
            <p className="text-xs text-[#3D4254]">Realized & accrued breakdown by month</p>
          </div>
          <div className="flex-1 min-h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyBarData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#3D4254' }} />
                <YAxis tick={{ fontSize: 11, fill: '#3D4254' }} />
                <Tooltip />
                <Bar dataKey="Revenue" fill="#265196" radius={[8, 8, 0, 0]} />
                <Bar dataKey="Expenses" fill="#061E57" radius={[8, 8, 0, 0]} />
                <Bar dataKey="Refunds" fill="#A3A5A8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
