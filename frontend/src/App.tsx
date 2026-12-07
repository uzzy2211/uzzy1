import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Receipt,
  PieChart,
  Bot,
  AlertTriangle,
  FileText,
  Settings,
  Radio,
  LogOut,
  ShieldCheck,
  Bell,
  Search,
  Calendar,
  Menu,
  X,
} from 'lucide-react';
import api from './services/api';
import { DashboardSummary, User } from './types';
import { AuthPage } from './components/AuthPage';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { ExpenseAnalyticsView } from './components/ExpenseAnalyticsView';
import { InvestigationView } from './components/InvestigationView';
import { AnomaliesView } from './components/AnomaliesView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';

export type Tab =
  | 'dashboard'
  | 'transactions'
  | 'analytics'
  | 'investigations'
  | 'anomalies'
  | 'reports'
  | 'settings';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [tab, setTab] = useState<Tab>('dashboard');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [dateRange, setDateRange] = useState('Last 90 Days');

  const [liveMode, setLiveMode] = useState(false);
  const [liveToast, setLiveToast] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const fetchSummary = async () => {
    setLoadingSummary(true);
    try {
      const { data } = await api.get('/dashboard/summary');
      setSummary(data);
    } finally {
      setLoadingSummary(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('finblackbox_token');
    if (!token) {
      setAuthChecked(true);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data);
        fetchSummary();
      })
      .catch(() => {
        localStorage.removeItem('finblackbox_token');
      })
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (!liveMode || !user) {
      wsRef.current?.close();
      wsRef.current = null;
      return;
    }
    const token = localStorage.getItem('finblackbox_token') || '';
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/transactions?token=${token}`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.event === 'new_transaction') {
          const tx = msg.transaction;
          setLiveToast(`Live ${tx.transaction_type}: ${tx.description} ($${tx.amount})`);
          fetchSummary();
          setTimeout(() => setLiveToast(null), 4000);
        }
      } catch {
        // ignore malformed
      }
    };

    return () => {
      ws.close();
    };
  }, [liveMode, user]);

  const handleLogout = () => {
    setLiveMode(false);
    localStorage.removeItem('finblackbox_token');
    setUser(null);
    setSummary(null);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#060A1C] flex items-center justify-center text-[#A3A5A8]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl navy-gradient-card flex items-center justify-center animate-pulse">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <span className="text-sm font-medium tracking-wide">Initializing FINBLACKBOX AI...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthPage
        onAuthSuccess={(_, loggedUser) => {
          setUser(loggedUser);
          fetchSummary();
        }}
      />
    );
  }

  const navItems: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'transactions', label: 'Transactions', icon: Receipt },
    { id: 'analytics', label: 'Expense Analytics', icon: PieChart },
    { id: 'investigations', label: 'AI Investigation', icon: Bot },
    { id: 'anomalies', label: 'Anomaly Detection', icon: AlertTriangle },
    { id: 'reports', label: 'Reports & Import', icon: FileText },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const mobileNavItems: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'transactions', label: 'Ledger', icon: Receipt },
    { id: 'analytics', label: 'Analytics', icon: PieChart },
    { id: 'investigations', label: 'AI Agents', icon: Bot },
    { id: 'reports', label: 'Reports', icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-[#060A1C] text-[#F2F2F3] flex flex-col lg:flex-row">
      {/* Desktop & Tablet Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-68 bg-[#060A1C] border-r border-white/10 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl navy-gradient-card flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">FINBLACKBOX AI</div>
              <div className="text-[11px] text-[#A3A5A8]">Financial Intelligence</div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-[#A3A5A8] hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${
                  active
                    ? 'navy-gradient-card text-white shadow-lg'
                    : 'text-[#A3A5A8] hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <button
            onClick={() => setLiveMode(!liveMode)}
            className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-xs font-medium transition-all ${
              liveMode
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'glass-surface text-[#A3A5A8] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2">
              <Radio className={`w-3.5 h-3.5 ${liveMode ? 'animate-pulse text-emerald-400' : ''}`} />
              Live Stream
            </span>
            <span>{liveMode ? 'ON' : 'OFF'}</span>
          </button>

          <div className="flex items-center justify-between px-2 py-1">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user.full_name}</div>
              <div className="text-[11px] text-[#A3A5A8] truncate">{user.business_name}</div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 rounded-xl text-[#A3A5A8] hover:text-white hover:bg-white/10 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-[#060A1C]/85 backdrop-blur-xl border-b border-white/10 px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl glass-surface text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative hidden sm:block w-64 md:w-80">
              <Search className="w-4 h-4 text-[#A3A5A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  if (e.target.value && tab !== 'transactions') {
                    setTab('transactions');
                  }
                }}
                placeholder="Search merchants, categories..."
                className="w-full pl-10 pr-4 py-2 rounded-2xl glass-surface text-sm text-white placeholder-[#A3A5A8] focus:outline-none focus:border-[#265196]"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 px-3.5 py-2 rounded-2xl glass-surface text-xs text-[#F2F2F3]">
              <Calendar className="w-3.5 h-3.5 text-[#A3A5A8]" />
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="bg-transparent focus:outline-none text-xs font-medium cursor-pointer"
              >
                <option value="Last 30 Days" className="bg-[#060A1C]">Last 30 Days</option>
                <option value="Last 90 Days" className="bg-[#060A1C]">Last 90 Days</option>
                <option value="Year to Date" className="bg-[#060A1C]">Year to Date</option>
              </select>
            </div>

            <button
              onClick={() => setTab('anomalies')}
              className="relative p-2.5 rounded-2xl glass-surface text-[#F2F2F3] hover:bg-white/10 transition"
              title="Anomaly Alerts"
            >
              <Bell className="w-4 h-4" />
              {summary && summary.anomaly_count > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold flex items-center justify-center text-white">
                  {summary.anomaly_count > 9 ? '9+' : summary.anomaly_count}
                </span>
              )}
            </button>

            <button
              onClick={() => setTab('settings')}
              className="w-9 h-9 rounded-2xl navy-gradient-card flex items-center justify-center text-xs font-bold text-white"
              title={user.full_name}
            >
              {user.full_name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </button>
          </div>
        </header>

        {/* Live WebSocket Toast */}
        {liveToast && (
          <div className="fixed bottom-24 lg:bottom-6 right-6 z-50 px-4 py-3 rounded-2xl navy-gradient-card text-white text-xs font-medium shadow-2xl flex items-center gap-2 border border-white/20">
            <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span>{liveToast}</span>
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {tab === 'dashboard' && (
            <DashboardView
              summary={summary}
              loading={loadingSummary}
              onRefresh={fetchSummary}
              onNavigate={setTab}
            />
          )}
          {tab === 'transactions' && (
            <TransactionsView
              initialSearch={globalSearch}
              onDataChanged={fetchSummary}
            />
          )}
          {tab === 'analytics' && (
            <ExpenseAnalyticsView summary={summary} onRefresh={fetchSummary} />
          )}
          {tab === 'investigations' && <InvestigationView />}
          {tab === 'anomalies' && <AnomaliesView onDataChanged={fetchSummary} />}
          {tab === 'reports' && <ReportsView onDataChanged={fetchSummary} />}
          {tab === 'settings' && (
            <SettingsView
              user={user}
              liveMode={liveMode}
              onToggleLive={() => setLiveMode(!liveMode)}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#060A1C]/95 backdrop-blur-xl border-t border-white/10 px-2 py-2 flex items-center justify-around">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-2xl transition ${
                active ? 'text-white bg-[#265196]/40' : 'text-[#A3A5A8]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
