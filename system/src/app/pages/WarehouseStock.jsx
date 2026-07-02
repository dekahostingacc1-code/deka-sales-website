/**
 * WarehouseStock.jsx — Employee View
 * Read-only. Employees can search, filter, and view stock levels.
 * No add / edit / delete controls.
 */

import { useState, useEffect } from 'react';
import { Search, Warehouse, AlertTriangle, CheckCircle2, XCircle, Package, Building2 } from 'lucide-react';
import { fetchStocks } from '../services/apiService';
import { formatDate } from '../services/dateUtils';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function StatusPill({ status }) {
  const map = {
    'ok':           'bg-green-100 text-green-700',
    'low':          'bg-amber-100 text-amber-700',
    'out of stock': 'bg-red-100 text-red-600',
  };
  const icons = {
    'ok':           <CheckCircle2 className="w-3 h-3" />,
    'low':          <AlertTriangle className="w-3 h-3" />,
    'out of stock': <XCircle className="w-3 h-3" />,
  };
  const cls = map[status] || 'bg-slate-100 text-slate-500';
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium ${cls}`}
      style={{ fontSize: '12px' }}>
      {icons[status] || null}
      {status || '—'}
    </span>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function WarehouseStock() {
  const [stocks, setStocks]         = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatus]   = useState('all');
  const [categoryFilter, setCategory] = useState('all');

  useEffect(() => {
    fetchStocks()
      .then(setStocks)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Derived filter options
  const categories = [...new Set(stocks.map(s => s.category).filter(Boolean))].sort();

  const filtered = stocks.filter(s => {
    const q = search.toLowerCase();
    const matchSearch = s.name?.toLowerCase().includes(q)
      || s.sku?.toLowerCase().includes(q)
      || s.category?.toLowerCase().includes(q)
      || s.location?.toLowerCase().includes(q);
    const matchStatus   = statusFilter === 'all' || s.status === statusFilter;
    const matchCategory = categoryFilter === 'all' || s.category === categoryFilter;
    return matchSearch && matchStatus && matchCategory;
  });

  // Summary counts
  const total    = stocks.length;
  const lowCount = stocks.filter(s => s.status === 'low').length;
  const outCount = stocks.filter(s => s.status === 'out of stock').length;
  const okCount  = stocks.filter(s => s.status === 'ok').length;

  return (
    <div className="space-y-5">

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Items',   value: total,    Icon: Warehouse,      color: 'bg-slate-100 text-slate-600' },
          { label: 'In Stock',      value: okCount,  Icon: CheckCircle2,   color: 'bg-green-100 text-green-600' },
          { label: 'Low Stock',     value: lowCount, Icon: AlertTriangle,  color: 'bg-amber-100 text-amber-600' },
          { label: 'Out of Stock',  value: outCount, Icon: XCircle,        color: 'bg-red-100 text-red-600' },
        ].map(({ label, value, Icon, color }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-slate-800 font-bold" style={{ fontSize: '22px' }}>{value}</p>
              <p className="text-slate-400" style={{ fontSize: '12px' }}>{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search item, SKU, or location…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 text-slate-700"
            style={{ fontSize: '13px' }}
          />
        </div>

        <select
          value={statusFilter}
          onChange={e => setStatus(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400"
          style={{ fontSize: '13px' }}
        >
          <option value="all">All Status</option>
          <option value="ok">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out of stock">Out of Stock</option>
        </select>

        <select
          value={categoryFilter}
          onChange={e => setCategory(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400"
          style={{ fontSize: '13px' }}
        >
          <option value="all">All Categories</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        <p className="text-slate-400 ml-auto" style={{ fontSize: '12px' }}>
          Showing {filtered.length} of {total} items
        </p>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <span className="w-7 h-7 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  {['SKU', 'Item Name', 'Category', 'Qty', 'Unit', 'Min Qty', 'Location', 'Branch', 'Last Updated', 'Status'].map(h => (
                    <th key={h}
                      className="px-4 py-3 text-left text-slate-500 whitespace-nowrap"
                      style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-16 text-center" >
                      <Package className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                      <p className="text-slate-400" style={{ fontSize: '14px' }}>No stock items found.</p>
                    </td>
                  </tr>
                ) : filtered.map(s => (
                  <tr
                    key={s.id}
                    className={`border-b border-slate-50 hover:bg-slate-50/60 transition-colors ${s.status === 'low' ? 'bg-amber-50/30' : s.status === 'out of stock' ? 'bg-red-50/30' : ''}`}
                  >
                    <td className="px-4 py-3 font-mono text-slate-600" style={{ fontSize: '12px' }}>{s.sku}</td>
                    <td className="px-4 py-3 text-slate-800 font-medium" style={{ fontSize: '13px' }}>{s.name}</td>
                    <td className="px-4 py-3">
                      {s.category
                        ? <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full" style={{ fontSize: '12px' }}>{s.category}</span>
                        : <span className="text-slate-300">—</span>}
                    </td>
                    <td className={`px-4 py-3 font-semibold ${s.status === 'out of stock' ? 'text-red-600' : s.status === 'low' ? 'text-amber-600' : 'text-slate-800'}`} style={{ fontSize: '13px' }}>
                      {Number(s.qty).toLocaleString('en-PH')}
                    </td>
                    <td className="px-4 py-3 text-slate-500" style={{ fontSize: '13px' }}>{s.unit || '—'}</td>
                    <td className="px-4 py-3 text-slate-500" style={{ fontSize: '13px' }}>
                      {s.min_qty != null ? Number(s.min_qty).toLocaleString('en-PH') : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-500" style={{ fontSize: '13px' }}>{s.location || '—'}</td>
                    <td className="px-4 py-3">
                      {s.branch_name
                        ? <span className="flex items-center gap-1 text-slate-500" style={{ fontSize: '12px' }}>
                            <Building2 className="w-3 h-3 text-orange-400 flex-shrink-0" />{s.branch_name}
                          </span>
                        : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-400 whitespace-nowrap" style={{ fontSize: '12px' }}>
                      {s.last_updated ? formatDate(s.last_updated) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={s.status} />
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
