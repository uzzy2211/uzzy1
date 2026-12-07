import React, { useState } from 'react';
import { UploadCloud, CheckCircle2, AlertCircle, FileSpreadsheet } from 'lucide-react';
import api from '../services/api';

interface UploadViewProps {
  onDataChanged: () => void;
}

export const UploadView: React.FC<UploadViewProps> = ({ onDataChanged }) => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await api.post('/upload/transactions', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data);
      onDataChanged();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Upload failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-2xl bg-[#111114] border border-zinc-800/80 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">CSV & Excel Transaction Import</h2>
            <p className="text-xs text-zinc-400">
              Automatic column alias detection, category normalization, and duplicate fingerprint filtering
            </p>
          </div>
        </div>

        <form onSubmit={handleUpload} className="space-y-4">
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-800 hover:border-emerald-500/50 rounded-2xl p-8 cursor-pointer bg-zinc-900/30 transition-colors">
            <UploadCloud className="w-10 h-10 text-zinc-500 mb-3" />
            <span className="text-sm font-medium text-zinc-200">
              {file ? file.name : 'Click to select .csv or .xlsx file'}
            </span>
            <span className="text-xs text-zinc-500 mt-1">Max 15MB • Supports standard accounting exports</span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>

          <button
            type="submit"
            disabled={!file || loading}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-sm disabled:opacity-50"
          >
            {loading ? 'Importing & Deduplicating...' : 'Upload & Process'}
          </button>
        </form>

        {error && (
          <div className="mt-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {result && (
          <div className="mt-6 p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 text-sm font-medium">
              <CheckCircle2 className="w-4 h-4" />
              Import Complete
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <p className="text-xl font-bold font-mono text-emerald-400">{result.imported}</p>
                <p className="text-xs text-zinc-400">Imported</p>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <p className="text-xl font-bold font-mono text-amber-400">{result.duplicates_skipped}</p>
                <p className="text-xs text-zinc-400">Duplicates Skipped</p>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <p className="text-xl font-bold font-mono text-rose-400">{result.total_errors}</p>
                <p className="text-xs text-zinc-400">Row Errors</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
