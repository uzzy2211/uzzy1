import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  AlertCircle,
  X,
} from 'lucide-react';
import api from '../services/api';
import { Transaction } from '../types';

interface TransactionsViewProps {
  initialSearch?: string;
  onDataChanged: () => void;
}

const fmt = (val: string | number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(val || 0));

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  initialSearch = '',
  onDataChanged,
}) => {
  const [items, setItems] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(initialSearch);
  const [txType, setTxType] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    description: '',
    category: 'SaaS Subscriptions',
    amount: '',
    transaction_type: 'REVENUE',
    status: 'SETTLED',
    vendor_or_customer: '',
    payment_method: 'Stripe',
  });

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  const loadTransactions = async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, page_size: 15 };
      if (search) params.search = search;
      if (txType) params.transaction_type = txType;
      const { data } = await api.get('/transactions', { params });
      setItems(data.items || []);
      setTotal(data.total || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, [page, txType, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/transactions', {
      ...form,
      amount: parseFloat(form.amount),
    });
    setShowAdd(false);
    setForm({ ...form, description: '', amount: '', vendor_or_customer: '' });
    loadTransactions();
    onDataChanged();
  };

  const handleDelete = async (id: number) => {
    await api.delete(`/transactions/${id}`);
    loadTransactions();
    onDataChanged();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Transactions Ledger</h2>
          <p className="text-sm text-[#A3A5A8]">{total} total records in database</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="px-4 py-2.5 rounded-2xl navy-gradient-card text-xs font-semibold text-white hover:opacity-95 transition flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Add Transaction</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#A3A5A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Filter by merchant, description, or category..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl glass-surface text-sm text-white placeholder-[#A3A5A8] focus:outline-none focus:border-[#265196]"
          />
        </div>

        {['', 'REVENUE', 'EXPENSE', 'REFUND'].map((t) => (
          <button
            key={t || 'ALL'}
            onClick={() => {
              setPage(1);
              setTxType(t);
            }}
            className={`px-4 py-2.5 rounded-2xl text-xs font-semibold transition ${
              txType === t
                ? 'bg-white text-[#060A1C]'
                : 'glass-surface text-[#A3A5A8] hover:text-white'
            }`}
          >
            {t || 'All Types'}
          </button>
        ))}
      </div>

      {/* Table Panel */}
      <div className="white-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 text-[11px] uppercase tracking-wider text-[#3D4254]">
                <th className="py-4 px-5 font-semibold">Merchant / Description</th>
                <th className="py-4 px-4 font-semibold">Category</th>
                <th className="py-4 px-4 font-semibold">Date</th>
                <th className="py-4 px-4 font-semibold">Status</th>
                <th className="py-4 px-4 font-semibold text-right">Amount</th>
                <th className="py-4 px-5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#3D4254]">
                    Loading transactions...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#3D4254]">
                    No transactions match your filter.
                  </td>
                </tr>
              ) : (
                items.map((tx) => {
                  const isRev = tx.transaction_type === 'REVENUE';
                  return (
                    <tr key={tx.id} className="hover:bg-[#F2F2F3]/60 transition">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              isRev
                                ? 'bg-emerald-50 text-emerald-600'
                                : 'bg-[#F2F2F3] text-[#061E57]'
                            }`}
                          >
                            {isRev ? (
                              <ArrowDownLeft className="w-4 h-4" />
                            ) : (
                              <ArrowUpRight className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-[#060A1C] flex items-center gap-1.5">
                              <span>{tx.vendor_or_customer || tx.description}</span>
                              {tx.is_anomaly && (
                                <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                              )}
                            </div>
                            <div className="text-xs text-[#3D4254]">{tx.description}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-[#3D4254]">
                        {tx.category}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#3D4254]">{tx.date}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                            tx.status === 'SETTLED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-bold ${
                          isRev ? 'text-emerald-600' : 'text-[#060A1C]'
                        }`}
                      >
                        {isRev ? '+' : '-'}
                        {fmt(tx.amount)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          onClick={() => handleDelete(tx.id)}
                          className="p-1.5 rounded-xl text-[#A3A5A8] hover:text-rose-600 hover:bg-rose-50 transition"
                          title="Delete transaction"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3.5 border-t border-gray-100 flex items-center justify-between text-xs text-[#3D4254]">
          <span>
            Page {page} · Showing {items.length} of {total}
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-xl bg-[#F2F2F3] font-semibold disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={page * 15 >= total}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-xl bg-[#061E57] text-white font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Add Transaction Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md white-panel p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#060A1C]">New Transaction</h3>
              <button onClick={() => setShowAdd(false)} className="p-1 text-[#3D4254]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-[#F2F2F3] text-sm text-[#060A1C]"
                />
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Amount"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-[#F2F2F3] text-sm text-[#060A1C]"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F2F2F3] text-sm text-[#060A1C]"
              />
              <input
                type="text"
                placeholder="Merchant / Customer"
                value={form.vendor_or_customer}
                onChange={(e) => setForm({ ...form, vendor_or_customer: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F2F2F3] text-sm text-[#060A1C]"
              />
              <input
                type="text"
                required
                placeholder="Category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F2F2F3] text-sm text-[#060A1C]"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={form.transaction_type}
                  onChange={(e) => setForm({ ...form, transaction_type: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-[#F2F2F3] text-sm text-[#060A1C]"
                >
                  <option value="REVENUE">REVENUE</option>
                  <option value="EXPENSE">EXPENSE</option>
                  <option value="REFUND">REFUND</option>
                </select>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-[#F2F2F3] text-sm text-[#060A1C]"
                >
                  <option value="SETTLED">SETTLED</option>
                  <option value="PENDING">PENDING</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-2xl navy-gradient-card text-white font-semibold text-sm mt-2"
              >
                Save Transaction
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
