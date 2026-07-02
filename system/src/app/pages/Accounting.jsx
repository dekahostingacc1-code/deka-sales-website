import { useState, useEffect } from 'react';
import { Navigate } from 'react-router';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { DollarSign, TrendingUp, TrendingDown, CreditCard, Search, Plus, X, AlertCircle, Pencil } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { EditRequestModal } from '../components/EditRequestModal';
import { FinanceNav } from '../components/FinanceNav';
import { fetchTransactions, createTransaction, updateTransaction } from '../services/apiService';
import { formatDate } from '../services/dateUtils';

const TRANSACTION_FIELDS = [
  { key: 'ref', label: 'Ref #' },
  { key: 'date', label: 'Date', type: 'date' },
  { key: 'description', label: 'Description', wide: true },
  { key: 'category', label: 'Category', type: 'select', options: ['Raw Materials','Labor','Utilities','Equipment','Logistics','Sales Revenue','Other'].map(v => ({ value: v, label: v })) },
  { key: 'type', label: 'Type', type: 'select', options: [{ value: 'income', label: 'Income' }, { value: 'expense', label: 'Expense' }] },
  { key: 'amount', label: 'Amount', type: 'number' },
  { key: 'status', label: 'Status', type: 'select', options: ['completed','pending','cancelled'].map(v => ({ value: v, label: v })) },
];

const formatRp = (v) => `Php ${Number(v).toLocaleString('id-ID')}`;
const categories = ['Raw Materials', 'Labor', 'Utilities', 'Equipment', 'Logistics', 'Sales Revenue', 'Other'];

const emptyForm = { ref: '', date: '', description: '', category: '', type: 'expense', amount: '' };

export function Accounting() {
  const currentUser = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [editRecord, setEditRecord] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchTransactions().then(setTransactions).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleField = (e) => setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const handleSubmit = async () => {
    setError('');
    if (!form.ref.trim()) return setError('Reference number is required.');
    if (!form.date) return setError('Date is required.');
    if (!form.description.trim()) return setError('Description is required.');
    if (!form.category) return setError('Category is required.');
    if (!form.amount || isNaN(Number(form.amount))) return setError('Valid amount is required.');

    setSubmitting(true);
    try {
      const created = await createTransaction({ ...form, amount: Number(form.amount) });
      setTransactions((p) => [created, ...p]);
      setShowModal(false);
      setForm(emptyForm);
    } catch (err) {
      setError(err.message || 'Failed to create transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = transactions.filter((t) => {
    const q = search.toLowerCase();
    const matchSearch = t.ref?.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q);
    const matchType = typeFilter === 'all' || t.type === typeFilter;
    return matchSearch && matchType;
  });

  if (currentUser.role !== 'admin' && currentUser.role !== 'accounting') return <Navigate to="/" replace />;

  const totalIncome = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const totalExpense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);

  return (
    <div className="space-y-5">

      {/* Finance Nav */}
      <FinanceNav active="accounting" />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Income', value: formatRp(totalIncome), icon: TrendingUp, color: 'bg-green-100 text-green-600' },
          { label: 'Total Expense', value: formatRp(totalExpense), icon: TrendingDown, color: 'bg-red-100 text-red-600' },
          { label: 'Net Profit', value: formatRp(totalIncome - totalExpense), icon: DollarSign, color: 'bg-blue-100 text-blue-600' },
          { label: 'Transactions', value: transactions.length, icon: CreditCard, color: 'bg-slate-100 text-slate-600' },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${s.color}`}><s.icon className="w-5 h-5" /></div>
            <div className="min-w-0">
              <p className="text-slate-800 font-semibold truncate" style={{ fontSize: typeof s.value === 'string' && s.value.length > 12 ? '12px' : '18px' }}>{s.value}</p>
              <p className="text-slate-400" style={{ fontSize: '11px' }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" placeholder="Search ref or description…" value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 text-slate-700" style={{ fontSize: '13px' }} />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400" style={{ fontSize: '13px' }}>
          <option value="all">All Types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
        <button onClick={() => { setShowModal(true); setError(''); setForm(emptyForm); }}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors ml-auto"
          style={{ fontSize: '13px', fontWeight: 500 }}>
          <Plus className="w-4 h-4" /> New Transaction
        </button>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <span className="w-6 h-6 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  {['Ref #', 'Date', 'Description', 'Category', 'Type', 'Amount', 'Status', 'Actions'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-slate-500 whitespace-nowrap"
                      style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-300" style={{ fontSize: '14px' }}>No transactions found.</td></tr>
                ) : filtered.map((t) => (
                  <tr key={t.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3 text-orange-500 font-medium" style={{ fontSize: '13px' }}>{t.ref}</td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '13px' }}>{formatDate(t.date)}</td>
                    <td className="px-4 py-3 text-slate-700 max-w-xs truncate" style={{ fontSize: '13px' }}>{t.description}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full" style={{ fontSize: '12px' }}>{t.category}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full font-medium ${t.type === 'income' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`} style={{ fontSize: '12px' }}>{t.type}</span>
                    </td>
                    <td className={`px-4 py-3 font-medium whitespace-nowrap ${t.type === 'income' ? 'text-green-700' : 'text-red-600'}`} style={{ fontSize: '13px' }}>
                      {t.type === 'income' ? '+' : '-'} {formatRp(t.amount)}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                    <td className="px-4 py-3">
                      <button onClick={() => setEditRecord(t)}
                        className="flex items-center gap-1 text-slate-400 hover:text-orange-500 transition-colors" style={{ fontSize: '12px' }}>
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-slate-800 font-semibold">New Transaction</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              {error && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-red-700" style={{ fontSize: '13px' }}>{error}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Ref # *</label>
                  <input name="ref" value={form.ref} onChange={handleField} placeholder="TXN-2026-0001"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Date *</label>
                  <input name="date" value={form.date} onChange={handleField} type="date"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Description *</label>
                <input name="description" value={form.description} onChange={handleField} placeholder="Raw Material Purchase – Steel Plates"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Category *</label>
                  <select name="category" value={form.category} onChange={handleField}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }}>
                    <option value="">Select…</option>
                    {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Type *</label>
                  <select name="type" value={form.type} onChange={handleField}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }}>
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Amount (Php) *</label>
                <input name="amount" value={form.amount} onChange={handleField} type="number" placeholder="78000000"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 pb-6">
              <button onClick={() => setShowModal(false)}
                className="px-5 py-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50" style={{ fontSize: '13px' }}>Cancel</button>
              <button onClick={handleSubmit} disabled={submitting}
                className="px-5 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white flex items-center gap-2" style={{ fontSize: '13px' }}>
                {submitting && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                Save Transaction
              </button>
            </div>
          </div>
        </div>
      )}

      {editRecord && (
        <EditRequestModal
          tableName="transactions"
          record={editRecord}
          fields={TRANSACTION_FIELDS}
          onClose={() => setEditRecord(null)}
          onDirectUpdate={async (data) => {
            const updated = await updateTransaction(editRecord.id, data);
            setTransactions(p => p.map(r => r.id === editRecord.id ? { ...r, ...updated } : r));
            setEditRecord(null);
          }}
        />
      )}
    </div>
  );
}


