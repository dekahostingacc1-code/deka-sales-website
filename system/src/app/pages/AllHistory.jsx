import { useState, useEffect, useCallback } from 'react';
import { Navigate } from 'react-router';
import { History, Search, Filter, RefreshCw } from 'lucide-react';
import { fetchAuditLogs } from '../services/apiService';

const CATEGORIES = [
  'material_request', 'stock_transfer', 'stock',
  'order', 'delivery', 'shipment',
  'disbursement', 'transaction', 'invoice',
  'incoming_request', 'user', 'project',
];

const ACTION_STYLES = {
  create:         'bg-green-100 text-green-700',
  update:         'bg-blue-100 text-blue-700',
  approve:        'bg-emerald-100 text-emerald-700',
  reject:         'bg-red-100 text-red-600',
  deactivate:     'bg-slate-200 text-slate-600',
  reset_password: 'bg-amber-100 text-amber-700',
};

const CATEGORY_STYLES = {
  material_request: 'bg-orange-100 text-orange-700',
  stock_transfer:   'bg-purple-100 text-purple-700',
  stock:            'bg-indigo-100 text-indigo-700',
  order:            'bg-cyan-100 text-cyan-700',
  delivery:         'bg-teal-100 text-teal-700',
  shipment:         'bg-sky-100 text-sky-700',
  disbursement:     'bg-pink-100 text-pink-700',
  transaction:      'bg-green-100 text-green-700',
  invoice:          'bg-yellow-100 text-yellow-700',
  incoming_request: 'bg-amber-100 text-amber-700',
  user:             'bg-slate-100 text-slate-700',
  project:          'bg-rose-100 text-rose-700',
};

function formatLabel(str) {
  return str.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatTs(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true,
  });
}

function Badge({ text, className }) {
  return (
    <span className={`px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${className}`} style={{ fontSize: '11px' }}>
      {formatLabel(text)}
    </span>
  );
}

export function AllHistory() {
  const currentUser = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();

  const [logs, setLogs]               = useState([]);
  const [loading, setLoading]         = useState(true);
  const [search, setSearch]           = useState('');
  const [categoryFilter, setCategory] = useState('');
  const [dateFrom, setDateFrom]       = useState('');
  const [dateTo, setDateTo]           = useState('');

  if (currentUser.role !== 'admin' && currentUser.role !== 'accounting') {
    return <Navigate to="/" replace />;
  }

  const load = useCallback(() => {
    setLoading(true);
    fetchAuditLogs({
      category:  categoryFilter || undefined,
      date_from: dateFrom || undefined,
      date_to:   dateTo   || undefined,
      limit:     200,
    })
      .then(setLogs)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [categoryFilter, dateFrom, dateTo]);

  useEffect(() => { load(); }, [load]);

  const filtered = search.trim()
    ? logs.filter((l) => {
        const q = search.toLowerCase();
        return (
          l.description?.toLowerCase().includes(q) ||
          l.performed_by_username?.toLowerCase().includes(q) ||
          l.branch_name?.toLowerCase().includes(q) ||
          l.category?.toLowerCase().includes(q) ||
          l.action?.toLowerCase().includes(q)
        );
      })
    : logs;

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center flex-shrink-0">
          <History className="w-5 h-5 text-slate-600" />
        </div>
        <div>
          <h2 className="text-slate-800 font-semibold" style={{ fontSize: '18px' }}>All History</h2>
          <p className="text-slate-400" style={{ fontSize: '12px' }}>Read-only audit trail — all branches</p>
        </div>
        <button
          onClick={load}
          className="ml-auto flex items-center gap-1.5 px-3 py-2 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-50 transition-colors"
          style={{ fontSize: '13px' }}
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-end">
        {/* Text search */}
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search description, user, branch…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 text-slate-700"
            style={{ fontSize: '13px' }}
          />
        </div>

        {/* Category */}
        <div className="flex flex-col gap-1">
          <label className="text-slate-500" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Category
          </label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400"
            style={{ fontSize: '13px' }}
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{formatLabel(c)}</option>
            ))}
          </select>
        </div>

        {/* Date From */}
        <div className="flex flex-col gap-1">
          <label className="text-slate-500" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            From
          </label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400"
            style={{ fontSize: '13px' }}
          />
        </div>

        {/* Date To */}
        <div className="flex flex-col gap-1">
          <label className="text-slate-500" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            To
          </label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400"
            style={{ fontSize: '13px' }}
          />
        </div>

        {/* Clear filters */}
        {(categoryFilter || dateFrom || dateTo) && (
          <button
            onClick={() => { setCategory(''); setDateFrom(''); setDateTo(''); }}
            className="px-3 py-2 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-50 transition-colors self-end"
            style={{ fontSize: '13px' }}
          >
            Clear
          </button>
        )}

        <div className="ml-auto self-end text-slate-400" style={{ fontSize: '12px' }}>
          {loading ? 'Loading…' : `${filtered.length} record${filtered.length !== 1 ? 's' : ''}`}
        </div>
      </div>

      {/* Table */}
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
                  {['Date & Time', 'Action', 'Category', 'Description', 'Performed By', 'Branch'].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-slate-500 whitespace-nowrap"
                      style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-300" style={{ fontSize: '14px' }}>
                      No audit records found.
                    </td>
                  </tr>
                ) : filtered.map((log) => (
                  <tr key={log.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                    {/* Date */}
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '12px' }}>
                      {formatTs(log.created_at)}
                    </td>

                    {/* Action badge */}
                    <td className="px-4 py-3">
                      <Badge
                        text={log.action}
                        className={ACTION_STYLES[log.action] || 'bg-slate-100 text-slate-600'}
                      />
                    </td>

                    {/* Category badge */}
                    <td className="px-4 py-3">
                      <Badge
                        text={log.category}
                        className={CATEGORY_STYLES[log.category] || 'bg-slate-100 text-slate-600'}
                      />
                    </td>

                    {/* Description */}
                    <td className="px-4 py-3 text-slate-700 max-w-sm" style={{ fontSize: '13px' }}>
                      <p className="truncate" title={log.description}>{log.description}</p>
                    </td>

                    {/* Performed by */}
                    <td className="px-4 py-3 whitespace-nowrap" style={{ fontSize: '13px' }}>
                      {log.performed_by_username ? (
                        <span className="text-slate-700 font-medium">{log.performed_by_username}</span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>

                    {/* Branch */}
                    <td className="px-4 py-3 whitespace-nowrap" style={{ fontSize: '13px' }}>
                      {log.branch_name ? (
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full" style={{ fontSize: '12px' }}>
                          {log.branch_name}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
