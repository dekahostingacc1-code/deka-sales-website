/**
 * WarehouseStockAdmin.jsx — Admin View
 * Full CRUD: add, edit, delete stock items.
 * Extends WarehouseStock with write controls.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Search, Plus, Edit2, Trash2, Warehouse,
  AlertTriangle, CheckCircle2, XCircle, Package,
  X, AlertCircle, Building2,
} from 'lucide-react';
import { fetchAllStocks, createStock, updateStock, deleteStock } from '../services/apiService';
import { formatDate } from '../services/dateUtils';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const UNITS = ['pcs', 'sets', 'boxes', 'rolls', 'kg', 'liters', 'meters', 'sheets', 'bags', 'pairs', 'bottles', 'drums'];
const CATEGORIES = ['Raw Materials', 'Finished Goods', 'Spare Parts', 'Packaging', 'Consumables', 'Tools', 'Safety', 'Office Supplies', 'Other'];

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
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium ${map[status] || 'bg-slate-100 text-slate-500'}`}
      style={{ fontSize: '12px' }}>
      {icons[status] || null}
      {status || '—'}
    </span>
  );
}

function ConfirmDialog({ message, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <p className="text-slate-800 font-medium mb-5" style={{ fontSize: '15px' }}>{message}</p>
        <div className="flex justify-end gap-3">
          <button onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            style={{ fontSize: '13px' }}>Cancel</button>
          <button onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600"
            style={{ fontSize: '13px' }}>Delete</button>
        </div>
      </div>
    </div>
  );
}

function Toast({ message, type, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-lg border
      ${type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
      {type === 'success'
        ? <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
        : <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />}
      <p style={{ fontSize: '13px', fontWeight: 500 }}>{message}</p>
      <button onClick={onClose} className="ml-2 opacity-50 hover:opacity-100"><X className="w-4 h-4" /></button>
    </div>
  );
}

const emptyForm = {
  sku: '', name: '', category: '', qty: '', unit: '',
  min_qty: '', location: '', last_updated: '', branch_id: '',
};

// ─── Component ────────────────────────────────────────────────────────────────

export function WarehouseStockAdmin() {
  const currentUser = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();
  const isAccounting = currentUser.role === 'accounting';
  const [stocks, setStocks]           = useState([]);
  const [loading, setLoading]         = useState(true);
  const [search, setSearch]           = useState('');
  const [statusFilter, setStatus]     = useState('all');
  const [categoryFilter, setCategory] = useState('all');
  const [branchFilter, setBranch]     = useState('current');
  const [modal, setModal]             = useState(null);   // null | 'create' | 'edit'
  const [editItem, setEditItem]       = useState(null);
  const [form, setForm]               = useState(emptyForm);
  const [saving, setSaving]           = useState(false);
  const [err, setErr]                 = useState('');
  const [confirm, setConfirm]         = useState(null);
  const [toast, setToast]             = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    fetchAllStocks()
      .then(setStocks)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const showToast = (message, type = 'success') => setToast({ message, type });

  const openCreate = () => {
    setForm({ ...emptyForm, last_updated: new Date().toISOString().slice(0, 10) });
    setEditItem(null);
    setErr('');
    setModal('create');
  };

  const openEdit = (item) => {
    setForm({
      sku:          item.sku,
      name:         item.name,
      category:     item.category || '',
      qty:          item.qty,
      unit:         item.unit || '',
      min_qty:      item.min_qty != null ? item.min_qty : '',
      location:     item.location || '',
      last_updated: item.last_updated ? item.last_updated.slice(0, 10) : '',
      branch_id:    item.branch_id || '',
    });
    setEditItem(item);
    setErr('');
    setModal('edit');
  };

  const handleField = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const handleSave = async () => {
    setErr('');
    if (!form.sku.trim())  return setErr('SKU is required.');
    if (!form.name.trim()) return setErr('Item name is required.');
    if (form.qty === '' || isNaN(Number(form.qty))) return setErr('Valid quantity is required.');

    const payload = {
      ...form,
      qty:      Number(form.qty),
      min_qty:  form.min_qty !== '' ? Number(form.min_qty) : null,
      branch_id: form.branch_id || undefined,
    };

    setSaving(true);
    try {
      if (modal === 'create') {
        const created = await createStock(payload);
        setStocks(p => [created, ...p]);
        showToast('Stock item added.');
      } else {
        const updated = await updateStock(editItem.id, payload);
        setStocks(p => p.map(s => s.id === editItem.id ? { ...s, ...updated } : s));
        showToast('Stock item updated.');
      }
      setModal(null);
    } catch (e) {
      setErr(e.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    try {
      await deleteStock(item.id);
      setStocks(p => p.filter(s => s.id !== item.id));
      showToast('Stock item deleted.');
    } catch (e) {
      showToast(e.message || 'Failed to delete.', 'error');
    } finally {
      setConfirm(null);
    }
  };

  // Derived filter options
  const categories = [...new Set(stocks.map(s => s.category).filter(Boolean))].sort();

  const filtered = stocks.filter(s => {
    const q = search.toLowerCase();
    const ms = s.name?.toLowerCase().includes(q) || s.sku?.toLowerCase().includes(q)
      || s.category?.toLowerCase().includes(q) || s.location?.toLowerCase().includes(q);
    const mSt = statusFilter === 'all' || s.status === statusFilter;
    const mCt = categoryFilter === 'all' || s.category === categoryFilter;
    const activeBranchId = localStorage.getItem('active_branch_id') || '';
    const mBr = branchFilter === 'all' ||
      (branchFilter === 'current' && activeBranchId && String(s.branch_id) === activeBranchId);
    return ms && mSt && mCt && mBr;
  });

  const total    = stocks.length;
  const lowCount = stocks.filter(s => s.status === 'low').length;
  const outCount = stocks.filter(s => s.status === 'out of stock').length;
  const okCount  = stocks.filter(s => s.status === 'ok').length;

  return (
    <div className="space-y-5">

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Items',  value: total,    Icon: Warehouse,     color: 'bg-slate-100 text-slate-600' },
          { label: 'In Stock',     value: okCount,  Icon: CheckCircle2,  color: 'bg-green-100 text-green-600' },
          { label: 'Low Stock',    value: lowCount, Icon: AlertTriangle, color: 'bg-amber-100 text-amber-600' },
          { label: 'Out of Stock', value: outCount, Icon: XCircle,       color: 'bg-red-100 text-red-600' },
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

      {/* Toolbar */}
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

        <select value={statusFilter} onChange={e => setStatus(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400"
          style={{ fontSize: '13px' }}>
          <option value="all">All Status</option>
          <option value="ok">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out of stock">Out of Stock</option>
        </select>

        <select value={categoryFilter} onChange={e => setCategory(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400"
          style={{ fontSize: '13px' }}>
          <option value="all">All Categories</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        <select value={branchFilter} onChange={e => setBranch(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400"
          style={{ fontSize: '13px' }}>
          <option value="current">Current Branch</option>
          <option value="all">All Branches</option>
        </select>
        {!isAccounting && (
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors ml-auto"
          style={{ fontSize: '13px', fontWeight: 500 }}
        >
          <Plus className="w-4 h-4" /> Add Stock Item
        </button>
        )}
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
                  {['SKU', 'Item Name', 'Category', 'Qty', 'Unit', 'Min Qty', 'Location', 'Branch', 'Last Updated', 'Last Modified', 'Status', 'Actions'].map(h => (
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
                    <td colSpan={12} className="px-4 py-16 text-center">
                      <Package className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                      <p className="text-slate-400" style={{ fontSize: '14px' }}>No stock items found.</p>

                      {!isAccounting && (
                      <button onClick={openCreate}
                        className="mt-3 px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600"
                        style={{ fontSize: '13px' }}>
                        Add First Item
                      </button>
                    )}
                    </td>
                  </tr>
                ) : filtered.map(s => (
                  <tr key={s.id}
                    className={`border-b border-slate-50 hover:bg-slate-50/60 transition-colors ${s.status === 'low' ? 'bg-amber-50/30' : s.status === 'out of stock' ? 'bg-red-50/30' : ''}`}>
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
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '12px' }}>
                      {s.updated_at ? formatDate(s.updated_at) : (s.last_updated ? formatDate(s.last_updated) : '—')}
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '12px' }}>
                      {s.last_modified_by_display || '—'}
                    </td>
                    <td className="px-4 py-3"><StatusPill status={s.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(s)} disabled={isAccounting}
                          className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                          title={isAccounting ? 'Admin only' : 'Edit'}>
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setConfirm(s)} disabled={isAccounting}
                          className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                          title={isAccounting ? 'Admin only' : 'Delete'}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-slate-800 font-semibold" style={{ fontSize: '16px' }}>
                {modal === 'create' ? 'Add Stock Item' : `Edit — ${editItem?.name}`}
              </h3>
              <button onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {err && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-red-700" style={{ fontSize: '13px' }}>{err}</p>
                </div>
              )}

              {/* Row 1 */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>
                    SKU <span className="text-red-400">*</span>
                  </label>
                  <input name="sku" value={form.sku} onChange={handleField}
                    placeholder="SKU-001"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50 font-mono"
                    style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>
                    Item Name <span className="text-red-400">*</span>
                  </label>
                  <input name="name" value={form.name} onChange={handleField}
                    placeholder="Steel Plate 10mm"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }} />
                </div>
              </div>

              {/* Row 2 */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Category</label>
                  <select name="category" value={form.category} onChange={handleField}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }}>
                    <option value="">Select…</option>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Location / Bin</label>
                  <input name="location" value={form.location} onChange={handleField}
                    placeholder="Bodega A – Rack 3"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }} />
                </div>
              </div>

              {/* Row 3 */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>
                    Qty <span className="text-red-400">*</span>
                  </label>
                  <input name="qty" value={form.qty} onChange={handleField}
                    type="number" min="0" placeholder="0"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Unit</label>
                  <select name="unit" value={form.unit} onChange={handleField}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }}>
                    <option value="">Select…</option>
                    {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Min Qty (low alert)</label>
                  <input name="min_qty" value={form.min_qty} onChange={handleField}
                    type="number" min="0" placeholder="10"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }} />
                </div>
              </div>

              {/* Row 4 */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Last Updated</label>
                  <input name="last_updated" value={form.last_updated} onChange={handleField}
                    type="date"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Branch</label>
                  <div className="w-full px-3 py-2.5 border border-slate-200 rounded-lg bg-slate-100 text-slate-500 flex items-center gap-1.5"
                    style={{ fontSize: '13px' }}>
                    <Building2 className="w-3.5 h-3.5 text-orange-400 flex-shrink-0" />
                    {localStorage.getItem('active_branch_name') || 'Current branch'}
                  </div>
                </div>
              </div>

              {/* Status hint */}
              <p className="text-slate-400" style={{ fontSize: '12px' }}>
                Status is computed automatically: <strong>ok</strong> if qty &gt; min qty, <strong>low</strong> if qty ≤ min qty, <strong>out of stock</strong> if qty = 0.
              </p>
            </div>

            <div className="flex justify-end gap-3 px-6 pb-6">
              <button onClick={() => setModal(null)}
                className="px-5 py-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                style={{ fontSize: '13px' }}>Cancel</button>
              <button onClick={handleSave} disabled={saving}
                className="px-5 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white flex items-center gap-2"
                style={{ fontSize: '13px' }}>
                {saving && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                {modal === 'create' ? 'Add Item' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete */}
      {confirm && (
        <ConfirmDialog
          message={`Delete "${confirm.name}" (${confirm.sku})? This cannot be undone.`}
          onConfirm={() => handleDelete(confirm)}
          onCancel={() => setConfirm(null)}
        />
      )}

      {/* Toast */}
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
