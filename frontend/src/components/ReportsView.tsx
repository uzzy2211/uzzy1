import React, { useEffect, useState } from 'react';
import { UploadCloud, FileText, Download, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { Investigation } from '../types';

interface ReportsViewProps {
  onDataChanged: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ onDataChanged }) => {
  const [reports, setReports] = useState<Investigation[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const loadReports = async () => {
    const { data } = await api.get('/investigations');
    setReports(data || []);
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setUploadResult(null);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post('/upload/transactions', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const count = data.imported ?? data.inserted ?? 0;
      setUploadResult(`Successfully imported ${count} transactions from ${file.name}.`);
      setFile(null);
      onDataChanged();
    } catch (err: any) {
      setUploadError(err.response?.data?.detail || 'Upload failed. Please check file format.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (id: number) => {
    const res = await api.get(`/investigations/${id}/download`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `finblackbox_report_${id}.md`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white tracking-tight">Reports & Data Import</h2>
        <p className="text-sm text-[#A3A5A8]">
          Upload CSV/Excel ledgers and export AI financial investigation reports
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* CSV / Excel Upload Card */}
        <form onSubmit={handleUpload} className="navy-gradient-card rounded-[2rem] p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl glass-surface flex items-center justify-center">
              <UploadCloud className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Import CSV / Excel</h3>
              <p className="text-xs text-sky-200/75">Supports .csv and .xlsx</p>
            </div>
          </div>

          <label className="block border-2 border-dashed border-white/25 rounded-2xl p-6 text-center cursor-pointer hover:border-white/50 transition">
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <div className="text-xs font-medium text-white">
              {file ? file.name : 'Click to select a .csv or .xlsx file'}
            </div>
          </label>

          {uploadResult && (
            <div className="p-3 rounded-2xl bg-emerald-500/20 text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{uploadResult}</span>
            </div>
          )}

          {uploadError && (
            <div className="p-3 rounded-2xl bg-rose-500/20 text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!file || uploading}
            className="w-full py-3 rounded-2xl bg-white text-[#060A1C] font-semibold text-sm disabled:opacity-50 hover:bg-[#F2F2F3] transition"
          >
            {uploading ? 'Importing...' : 'Upload & Process'}
          </button>
        </form>

        {/* Investigation Reports List */}
        <div className="lg:col-span-2 white-panel p-6">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5 text-[#265196]" />
            <h3 className="text-base font-bold text-[#060A1C]">Investigation Reports</h3>
          </div>

          {reports.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#3D4254]">
              No investigation reports generated yet.
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {reports.map((rep) => (
                <div key={rep.id} className="py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#060A1C] truncate">{rep.query}</div>
                    <div className="text-xs text-[#3D4254] mt-0.5">
                      Risk: {rep.risk_level} · {rep.agent_reports.length} agents ·{' '}
                      {new Date(rep.created_at).toLocaleString()}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDownload(rep.id)}
                    className="px-3.5 py-2 rounded-2xl bg-[#061E57] text-white text-xs font-semibold hover:bg-[#265196] transition flex items-center gap-1.5 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
