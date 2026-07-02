import { useState, useEffect } from 'react';
import {
  Package, Plus, X, Search, AlertTriangle, CheckCircle2,
  AlertCircle, RefreshCw, Building2, Edit2, Trash2,
} from 'lucide-react';
import {
  fetchStocksByBranch, createStockItem, updateStockItem, deleteStockItem,
} from '../services/apiService';
import { formatDate } from '../services/dateUtils';

const CATEGORIES = ['Raw Materials', 'Supplies', 'Equipment', 'Spare Parts', 'Consumables', 'Other'];
const UNITS      = ['pcs', 'kg', 'liters', 'meters', 'boxes', 'rolls', 'sets', 'bags', 'sheets'];

const BRANCHES = [
  { id: 'bacolod', label: 'Bacolod', full: 'Bacolod Branch',  activeBg: 'bg-blue-500'   },
  { id: 'iloilo',  label: 'Iloilo',  full: 'Iloilo Branch',   activeBg: 'bg-violet-500' },
  { id: 'palawan', label: 'Palawan', full: 'Palawan Branch',  activeBg: 'bg-teal-500'   },
  { id: 'makati',  label: 'Makati',  full: 'Makati Branch',   activeBg: 'bg-orange-500' },
];

function getStockStatus(qty, min_qty) {
  if (qty === 0)               return { label: 'Out of Stock', color: 'bg-red-100 text-red-700',    icon: 'out' };
  if (min_qty && qty <= min_qty) return { label: 'Low Stock',  color: 'bg-amber-100 text-amber-700', icon: 'low' };
  return                              { label: 'In Stock',     color: 'bg-green-100 text-green-700', icon: 'ok'  };
}

function StatusPill({ qty, min_qty }) {
  const s = getStockStatus(qty, min_qty);
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${s.color}`} style={{ fontSize: '12px', fontWeight: 500 }}>
      {s.icon === 'out' && <AlertCircle className="w-3 h-3" />}
      {s.icon === 'low' && <AlertTriangle className="w-3 h-3" />}
      {s.icon === 'ok'  && <CheckCircle2 className="w-3 h-3" />}
      {s.label}
    </span>
  );
}

function Toast({ message, type, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-lg border
      ${type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
      {type === 'success' ? <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />}
      <p style={{ fontSize: '13px', fontWeight: 500 }}>{message}</p>
      <button onClick={onClose} className="ml-2 opacity-50 hover:opacity-100"><X className="w-4 h-4" /></button>
    </div>
  );
}

const emptyForm = { name: '', sku: '', category: '', qty: '', unit: 'pcs', min_qty: '', location: '' };
const inp = 'w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20';

function ItemModal({ item, branchId, onClose, onSave }) {
  const currentUser     = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();
  const preparedByName  = currentUser.username || 'Unknown';
  const preparedByEmail = currentUser.email    || '';
  const [form, setForm]             = useState(item ? { name: item.name, sku: item.sku || '', category: item.category || '', qty: String(item.qty), unit: item.unit || 'pcs', min_qty: String(item.min_qty || ''), location: item.location || '' } : { ...emptyForm });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]           = useState('');
  const branch = BRANCHES.find(b => b.id === branchId) || BRANCHES[0];
  const handle = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const submit = async () => {
    if (!form.name.trim()) return setError('Item name is required.');
    if (form.qty === '' || isNaN(Number(form.qty)) || Number(form.qty) < 0) return setError('Valid quantity is required.');
    setSubmitting(true);
    try {
      await onSave({ name: form.name.trim(), sku: form.sku.trim() || null, category: form.category || null, qty: Number(form.qty), unit: form.unit, min_qty: form.min_qty ? Number(form.min_qty) : null, location: form.location.trim() || null, branch_key: branchId, prepared_by_label: preparedByName, prepared_by_email: preparedByEmail }, item?.id);
      onClose();
    } catch (err) { setError(err.message || 'Failed to save item.'); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <div>
            <h2 className="text-slate-900" style={{ fontSize: '17px', fontWeight: 600 }}>{item ? 'Edit Stock Item' : 'Add Stock Item'}</h2>
            <p className="text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>{branch.full}</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"><X className="w-4 h-4" /></button>
        </div>
        <div className="px-6 py-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <p className="text-red-700" style={{ fontSize: '13px' }}>{error}</p>
            </div>
          )}
          <div>
            <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Item Name <span className="text-red-500">*</span></label>
            <input name="name" value={form.name} onChange={handle} placeholder="e.g. Steel Pipe 2in" className={inp} style={{ fontSize: '14px' }} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>SKU / Code</label>
              <input name="sku" value={form.sku} onChange={handle} placeholder="e.g. STL-001" className={inp} style={{ fontSize: '14px' }} />
            </div>
            <div>
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Category</label>
              <select name="category" value={form.category} onChange={handle} className={inp} style={{ fontSize: '14px' }}>
                <option value="">Select…</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Quantity <span className="text-red-500">*</span></label>
              <input name="qty" type="number" min="0" value={form.qty} onChange={handle} placeholder="0" className={inp} style={{ fontSize: '14px' }} />
            </div>
            <div>
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Unit</label>
              <select name="unit" value={form.unit} onChange={handle} className={inp} style={{ fontSize: '14px' }}>
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Min. Qty (Low Stock Alert)</label>
              <input name="min_qty" type="number" min="0" value={form.min_qty} onChange={handle} placeholder="e.g. 10" className={inp} style={{ fontSize: '14px' }} />
            </div>
            <div>
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Location / Shelf</label>
              <input name="location" value={form.location} onChange={handle} placeholder="e.g. Warehouse A" className={inp} style={{ fontSize: '14px' }} />
            </div>
          </div>
          <div className="rounded-xl bg-orange-50 border border-orange-200 px-4 py-3">
            <p className="text-slate-600 mb-2" style={{ fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Prepared By</p>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white font-semibold" style={{ fontSize: '13px' }}>{preparedByName.slice(0, 2).toUpperCase()}</span>
              </div>
              <div>
                <p className="text-slate-800 font-medium" style={{ fontSize: '13px' }}>{preparedByName}</p>
                {preparedByEmail && <p className="text-slate-500" style={{ fontSize: '12px' }}>{preparedByEmail}</p>}
              </div>
            </div>
            <p className="text-slate-400 mt-2" style={{ fontSize: '11px' }}>Locked to your account — cannot be changed.</p>
          </div>
        </div>
        <div className="flex gap-3 px-6 pb-6">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors" style={{ fontSize: '13px', fontWeight: 500 }}>Cancel</button>
          <button onClick={submit} disabled={submitting} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white rounded-lg transition-colors" style={{ fontSize: '13px', fontWeight: 600 }}>
            {submitting ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : (item ? 'Save Changes' : 'Add Item')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Stocks() {
  const [activeBranch, setActiveBranch]     = useState('bacolod');
  const [items, setItems]                   = useState([]);
  const [loading, setLoading]               = useState(false);
  const [search, setSearch]                 = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter]     = useState('all');
  const [modal, setModal]                   = useState(null);
  const [toast, setToast]                   = useState(null);
  const [refreshing, setRefreshing]         = useState(false);
  const [summaryCounts, setSummaryCounts]   = useState({});

  const showToast = (msg, type = 'success') => setToast({ message: msg, type });

  const loadBranch = async (branchId, quiet = false) => {
    if (!quiet) setLoading(true); else setRefreshing(true);
    try {
      const data = await fetchStocksByBranch(branchId);
      setItems(data);
      setSummaryCounts(p => ({ ...p, [branchId]: data.length }));
    } catch { showToast('Failed to load stock data.', 'error'); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => {
    setSearch(''); setCategoryFilter('all'); setStatusFilter('all');
    loadBranch(activeBranch);
  }, [activeBranch]);

  const handleSave = async (payload, itemId) => {
    if (itemId) { await updateStockItem(itemId, payload); showToast('Item updated.'); }
    else        { await createStockItem(payload);         showToast('Item added.');   }
    await loadBranch(activeBranch, true);
  };

  const handleDelete = async (item) => {
    if (!confirm(`Delete "${item.name}"?`)) return;
    try { await deleteStockItem(item.id); showToast('Item deleted.'); await loadBranch(activeBranch, true); }
    catch (err) { showToast(err.message || 'Failed to delete.', 'error'); }
  };

  const branch   = BRANCHES.find(b => b.id === activeBranch);
  const inStock  = items.filter(i => i.qty > 0 && (!i.min_qty || i.qty > i.min_qty)).length;
  const lowStock = items.filter(i => i.min_qty && i.qty > 0 && i.qty <= i.min_qty).length;
  const outStock = items.filter(i => i.qty === 0).length;

  const filtered = items.filter(i => {
    const q           = search.toLowerCase();
    const matchSearch = !q || i.name.toLowerCase().includes(q) || (i.sku || '').toLowerCase().includes(q) || (i.category || '').toLowerCase().includes(q);
    const matchCat    = categoryFilter === 'all' || i.category === categoryFilter;
    const s           = getStockStatus(i.qty, i.min_qty);
    const matchStatus = statusFilter === 'all' || s.icon === statusFilter;
    return matchSearch && matchCat && matchStatus;
  });

  const presentCategories = [...new Set(items.map(i => i.category).filter(Boolean))];

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-slate-900" style={{ fontSize: '22px', fontWeight: 600 }}>Stock Management</h1>
          <p className="text-slate-500 mt-0.5" style={{ fontSize: '13px' }}>Company-wide inventory across all branches.</p>
        </div>
        <button onClick={() => loadBranch(activeBranch, true)} disabled={refreshing}
          className="flex items-center gap-2 px-3 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors" style={{ fontSize: '13px' }}>
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Branch tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-1.5 flex gap-1">
        {BRANCHES.map(b => {
          const isActive = activeBranch === b.id;
          const count    = summaryCounts[b.id];
          return (
            <button key={b.id} onClick={() => setActiveBranch(b.id)}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg transition-all ${isActive ? `${b.activeBg} shadow-sm` : 'hover:bg-slate-50'}`}>
              <Building2 className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span className={`font-medium ${isActive ? 'text-white' : 'text-slate-600'}`} style={{ fontSize: '13px' }}>{b.label}</span>
              {count !== undefined && (
                <span className={`px-1.5 py-0.5 rounded-full text-xs font-semibold ${isActive ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'In Stock',     value: inStock,  color: 'text-green-600', bg: 'bg-green-50 border-green-200' },
          { label: 'Low Stock',    value: lowStock, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
          { label: 'Out of Stock', value: outStock, color: 'text-red-500',   bg: 'bg-red-50 border-red-200'     },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border px-5 py-4 ${s.bg}`}>
            <p className="text-slate-500 mb-1" style={{ fontSize: '12px' }}>{s.label}</p>
            <p className={`font-bold ${s.color}`} style={{ fontSize: '28px' }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-56">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" placeholder={`Search in ${branch.full}…`} value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 text-slate-700"
            style={{ fontSize: '13px' }} />
        </div>
        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-500 bg-white" style={{ fontSize: '13px' }}>
          <option value="all">All Categories</option>
          {presentCategories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-500 bg-white" style={{ fontSize: '13px' }}>
          <option value="all">All Status</option>
          <option value="ok">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>
        <p className="text-slate-400" style={{ fontSize: '12px' }}>{filtered.length} of {items.length}</p>
        <button onClick={() => setModal({ branchId: activeBranch, item: null })}
          className={`flex items-center gap-2 px-4 py-2 ${branch.activeBg} hover:opacity-90 text-white rounded-lg transition-colors ml-auto`}
          style={{ fontSize: '13px', fontWeight: 500 }}>
          <Plus className="w-4 h-4" /> Add Item
        </button>
      </div>

      {/* Item list */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <span className="w-7 h-7 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center">
            <Package className="w-10 h-10 mx-auto mb-3 text-slate-200" />
            <p className="text-slate-400" style={{ fontSize: '14px' }}>
              {items.length === 0 ? `No items yet in ${branch.full}. Click "Add Item" to start.` : 'No items match your filters.'}
            </p>
          </div>
        ) : (
          <>
            {/* Table header */}
            <div className="grid border-b border-slate-100 bg-slate-50 px-5 py-3 gap-4"
              style={{ gridTemplateColumns: '1fr 100px 80px 130px 160px 180px auto' }}>
              {['Item', 'Qty', 'Min Qty', 'Category', 'Location', 'Prepared By', ''].map(h => (
                <p key={h} className="text-slate-500" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</p>
              ))}
            </div>
            {/* Rows */}
            <div className="divide-y divide-slate-50">
              {filtered.map(item => {
                const status = getStockStatus(item.qty, item.min_qty);
                return (
                  <div key={item.id} className="grid items-center px-5 py-3.5 hover:bg-slate-50/60 transition-colors gap-4"
                    style={{ gridTemplateColumns: '1fr 100px 80px 130px 160px 180px auto' }}>
                    {/* Name */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${status.icon === 'ok' ? 'bg-green-500' : status.icon === 'low' ? 'bg-amber-500' : 'bg-red-500'}`} />
                      <div className="min-w-0">
                        <p className="text-slate-800 font-medium truncate" style={{ fontSize: '13px' }}>{item.name}</p>
                        {item.sku && <p className="text-slate-400 font-mono" style={{ fontSize: '11px' }}>{item.sku}</p>}
                      </div>
                    </div>
                    {/* Qty */}
                    <p className="font-semibold text-slate-700" style={{ fontSize: '13px' }}>
                      {item.qty} <span className="text-slate-400 font-normal" style={{ fontSize: '11px' }}>{item.unit || 'pcs'}</span>
                    </p>
                    {/* Min qty */}
                    <p className="text-slate-400" style={{ fontSize: '13px' }}>{item.min_qty ?? '—'}</p>
                    {/* Category */}
                    <div>
                      {item.category
                        ? <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full" style={{ fontSize: '11px', fontWeight: 500 }}>{item.category}</span>
                        : <span className="text-slate-300" style={{ fontSize: '12px' }}>—</span>}
                    </div>
                    {/* Location */}
                    <p className="text-slate-500 truncate" style={{ fontSize: '12px' }}>
                      {item.location ? `📍 ${item.location}` : <span className="text-slate-300">—</span>}
                    </p>
                    {/* Prepared by */}
                    <div className="min-w-0">
                      {(item.prepared_by_label || item.prepared_by) ? (
                        <>
                          <p className="text-slate-600 font-medium truncate" style={{ fontSize: '12px' }}>{item.prepared_by_label || item.prepared_by}</p>
                          {item.prepared_by_email && <p className="text-slate-400 truncate" style={{ fontSize: '11px' }}>{item.prepared_by_email}</p>}
                          {item.last_updated && <p className="text-slate-300" style={{ fontSize: '11px' }}>{formatDate(item.last_updated)}</p>}
                        </>
                      ) : <span className="text-slate-300" style={{ fontSize: '12px' }}>—</span>}
                    </div>
                    {/* Actions */}
                    <div className="flex items-center gap-1">
                      <StatusPill qty={item.qty} min_qty={item.min_qty} />
                      <button onClick={() => setModal({ branchId: activeBranch, item })}
                        className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-colors ml-1" title="Edit">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => handleDelete(item)}
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {modal && <ItemModal item={modal.item} branchId={modal.branchId} onClose={() => setModal(null)} onSave={handleSave} />}
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}