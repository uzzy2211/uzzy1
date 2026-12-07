import React, { useEffect, useState } from 'react';
import { AlertTriangle, Radar, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import { Transaction } from '../types';

interface AnomaliesViewProps {
  onDataChanged: () => void;
}

const fmt = (val: string | number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(val || 0));

export const AnomaliesView: React.FC<AnomaliesViewProps> = ({ onDataChanged }) => {
  const [anomalies, setAnomalies] = useState<Transaction[]>([]);
  const [scanning, setScanning] = useState(false);
  const [lastScanMsg, setLastScanMsg] = useState<string | null>(null);

  const loadAnomalies = async () => {
    const { data } = await api.get('/anomalies');
    setAnomalies(data.anomalies || data.items || []);
  };

  useEffect(() => {
    loadAnomalies();
  }, []);

  const handleScan = async () => {
    setScanning(true);
    try {
      const { data } = await api.post('/anomalies/scan');
      setLastScanMsg(`Scanned ${data.scanned} transactions · Flagged ${data.flagged} anomalies`);
      await loadAnomalies();
      onDataChanged();
    } finally {
      setScanning(false);
    }
  };

  const highRisk = anomalies.filter((a) => (a.anomaly_score || 0) >= 0.15).length;
  const medRisk = anomalies.filter(
    (a) => (a.anomaly_score || 0) >= 0.05 && (a.anomaly_score || 0) < 0.15
  ).length;
  const lowRisk = Math.max(0, anomalies.length - highRisk - medRisk);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Anomaly Detection</h2>
          <p className="text-sm text-[#A3A5A8]">
            Isolation Forest, Statistical Z-Score, Category Spike, Refund & Duplicate checks
          </p>
        </div>
        <button
          onClick={handleScan}
          disabled={scanning}
          className="px-5 py-2.5 rounded-2xl navy-gradient-card text-xs font-semibold text-white hover:opacity-95 transition flex items-center gap-2"
        >
          <Radar className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
          <span>{scanning ? 'Scanning Ledger...' : 'Run ML Anomaly Scan'}</span>
        </button>
      </div>

      {/* Severity Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="navy-gradient-card rounded-3xl p-5">
          <div className="text-xs text-sky-200/80">Total Anomalies</div>
          <div className="text-2xl font-bold text-white mt-1">{anomalies.length}</div>
        </div>
        <div className="glass-surface rounded-3xl p-5">
          <div className="text-xs text-[#A3A5A8]">High-Risk Alerts</div>
          <div className="text-2xl font-bold text-rose-400 mt-1">{highRisk}</div>
        </div>
        <div className="glass-surface rounded-3xl p-5">
          <div className="text-xs text-[#A3A5A8]">Medium-Risk Alerts</div>
          <div className="text-2xl font-bold text-amber-300 mt-1">{medRisk}</div>
        </div>
        <div className="glass-surface rounded-3xl p-5">
          <div className="text-xs text-[#A3A5A8]">Low-Risk Alerts</div>
          <div className="text-2xl font-bold text-sky-300 mt-1">{lowRisk}</div>
        </div>
      </div>

      {lastScanMsg && (
        <div className="p-4 rounded-2xl glass-surface text-xs font-medium text-sky-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>{lastScanMsg}</span>
        </div>
      )}

      <div className="white-panel p-6">
        {anomalies.length === 0 ? (
          <div className="py-12 text-center text-[#3D4254] text-sm">
            No anomalies currently flagged. Run an ML scan to analyze your ledger.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {anomalies.map((tx) => (
              <div
                key={tx.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#060A1C]">
                      {tx.vendor_or_customer || tx.description}
                    </div>
                    <div className="text-xs text-[#3D4254]">
                      TX #{tx.id} · {tx.category} · {tx.date} · {tx.transaction_type}
                    </div>
                    {tx.anomaly_reason && (
                      <div className="text-xs text-rose-600 font-medium mt-1">
                        {tx.anomaly_reason}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base font-bold text-[#060A1C]">{fmt(tx.amount)}</div>
                  {tx.anomaly_score !== null && (
                    <span className="text-[11px] font-semibold text-[#3D4254]">
                      Score: {Number(tx.anomaly_score).toFixed(3)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
