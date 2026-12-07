import React, { useEffect, useState } from 'react';
import {
  Bot,
  Send,
  ShieldAlert,
  CheckCircle2,
  Download,
  Sparkles,
  FileSearch,
} from 'lucide-react';
import api from '../services/api';
import { Investigation } from '../types';

const FIVE_AGENTS = [
  { name: 'Orchestrator', role: 'Query Routing & Synthesis' },
  { name: 'Revenue Analyst', role: 'Invoices & Receivables' },
  { name: 'Expense Analyst', role: 'Operating Spend & Spikes' },
  { name: 'Refund Investigator', role: 'Chargebacks & Returns' },
  { name: 'Cash Flow Analyst', role: 'Liquidity & Cash Gap' },
];

export const InvestigationView: React.FC = () => {
  const [query, setQuery] = useState('Why is realized cash flow lower than accounting profit?');
  const [running, setRunning] = useState(false);
  const [active, setActive] = useState<Investigation | null>(null);
  const [history, setHistory] = useState<Investigation[]>([]);

  const loadHistory = async () => {
    const { data } = await api.get('/investigations');
    setHistory(data || []);
    if (!active && data && data.length > 0) {
      setActive(data[0]);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleInvestigate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setRunning(true);
    try {
      const { data } = await api.post('/investigations', { query });
      setActive(data);
      loadHistory();
    } finally {
      setRunning(false);
    }
  };

  const handleDownload = async (id: number) => {
    const res = await api.get(`/investigations/${id}/download`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `finblackbox_investigation_${id}.md`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const riskBadge = (risk: string) => {
    switch (risk) {
      case 'CRITICAL':
      case 'HIGH':
        return 'bg-rose-500/20 text-rose-200 border-rose-400/30';
      case 'MEDIUM':
        return 'bg-amber-500/20 text-amber-200 border-amber-400/30';
      default:
        return 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white tracking-tight">AI Financial Investigation</h2>
        <p className="text-sm text-[#A3A5A8]">
          5-Agent LangGraph orchestration backed by deterministic SQL & Decimal metrics
        </p>
      </div>

      {/* Query Bar */}
      <form onSubmit={handleInvestigate} className="navy-gradient-card rounded-[2rem] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Sparkles className="w-4 h-4 text-sky-300 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask the 5-agent team to investigate your financials..."
              className="w-full pl-11 pr-4 py-3.5 rounded-2xl glass-surface text-sm text-white placeholder-sky-200/60 focus:outline-none focus:border-white/40"
            />
          </div>
          <button
            type="submit"
            disabled={running}
            className="px-6 py-3.5 rounded-2xl bg-white text-[#060A1C] font-semibold text-sm hover:bg-[#F2F2F3] transition flex items-center justify-center gap-2 shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>{running ? 'Investigating...' : 'Run Investigation'}</span>
          </button>
        </div>

        {/* 5-Agent Pipeline Status */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mt-5">
          {FIVE_AGENTS.map((ag) => {
            const report = active?.agent_reports.find((r) => r.agent_name === ag.name);
            const completed =
              ag.name === 'Orchestrator' ? Boolean(active) : Boolean(report);
            return (
              <div key={ag.name} className="glass-surface rounded-2xl p-3">
                <div className="flex items-center justify-between mb-1">
                  <Bot className="w-3.5 h-3.5 text-sky-300" />
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      running
                        ? 'bg-sky-400/20 text-sky-200 animate-pulse'
                        : completed
                        ? 'bg-emerald-400/20 text-emerald-200'
                        : 'bg-white/10 text-[#A3A5A8]'
                    }`}
                  >
                    {running ? 'ACTIVE' : completed ? 'DONE' : 'READY'}
                  </span>
                </div>
                <div className="text-xs font-semibold text-white truncate">{ag.name}</div>
                <div className="text-[10px] text-sky-200/70 truncate">{ag.role}</div>
              </div>
            );
          })}
        </div>
      </form>

      {/* Active Investigation Report */}
      {active && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {/* Executive Summary */}
            <div className="white-panel p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="w-5 h-5 text-[#265196]" />
                  <h3 className="text-base font-bold text-[#060A1C]">Executive Summary</h3>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full border ${riskBadge(
                      active.risk_level
                    )} bg-[#061E57]`}
                  >
                    RISK: {active.risk_level}
                  </span>
                  <button
                    onClick={() => handleDownload(active.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#F2F2F3] hover:bg-gray-200 text-[#060A1C] text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export</span>
                  </button>
                </div>
              </div>
              <p className="text-sm text-[#3D4254] leading-relaxed">{active.executive_summary}</p>

              {active.recommendations.length > 0 && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="text-xs font-bold text-[#060A1C] uppercase tracking-wider mb-2">
                    Recommended Actions
                  </div>
                  <ul className="space-y-1.5">
                    {active.recommendations.map((rec, i) => (
                      <li key={i} className="text-xs text-[#3D4254] flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Agent Findings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {active.agent_reports.map((rep) => (
                <div key={rep.id} className="soft-panel p-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#061E57]">{rep.agent_name}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {rep.status}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#060A1C] mb-2">{rep.summary}</p>
                  <ul className="space-y-1">
                    {rep.findings.map((f, idx) => (
                      <li key={idx} className="text-[11px] text-[#3D4254]">
                        • {f}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Supporting Evidence & History */}
          <div className="space-y-4">
            <div className="white-panel p-5">
              <div className="flex items-center gap-2 mb-3">
                <FileSearch className="w-4 h-4 text-[#265196]" />
                <h3 className="text-sm font-bold text-[#060A1C]">
                  Verified Evidence ({active.evidence_items.length})
                </h3>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {active.evidence_items.map((ev) => (
                  <div key={ev.id} className="p-3 rounded-2xl bg-[#F2F2F3] text-xs">
                    <div className="font-semibold text-[#061E57]">
                      TX #{ev.transaction_id} · {ev.agent_name}
                    </div>
                    <div className="text-[#3D4254] mt-0.5">{ev.note}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-surface rounded-3xl p-5">
              <div className="text-xs font-semibold text-[#A3A5A8] uppercase tracking-wider mb-3">
                Recent Investigations
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {history.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActive(item)}
                    className={`w-full text-left p-3 rounded-2xl transition text-xs ${
                      active.id === item.id
                        ? 'bg-[#265196] text-white'
                        : 'bg-white/5 text-[#F2F2F3] hover:bg-white/10'
                    }`}
                  >
                    <div className="font-semibold line-clamp-1">{item.query}</div>
                    <div className="text-[10px] opacity-75 mt-0.5">
                      Risk: {item.risk_level} · {new Date(item.created_at).toLocaleDateString()}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
