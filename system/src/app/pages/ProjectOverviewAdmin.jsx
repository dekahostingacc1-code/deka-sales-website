import { useState, useEffect } from 'react';
import {
  MapPin, Users, Package, Calendar, Plus, X, Search, Edit2, Trash2,
  AlertCircle, CheckCircle2, HardHat, Building2, ChevronDown, ChevronUp,
  RefreshCw,
} from 'lucide-react';
import { fetchProjects, createProject, updateProject, deleteProject, fetchAllBranches, fetchBranchUsers, fetchStocksByBranch } from '../services/apiService';
import { formatDate } from '../services/dateUtils';

const STATUS_OPTIONS = ['active','ongoing','on_hold','completed','cancelled'];
const STATUS_MAP = {
  active:    { label: 'Active',    color: 'bg-green-100 text-green-700' },
  ongoing:   { label: 'Ongoing',   color: 'bg-blue-100 text-blue-700'   },
  completed: { label: 'Completed', color: 'bg-slate-100 text-slate-600' },
  on_hold:   { label: 'On Hold',   color: 'bg-amber-100 text-amber-700' },
  cancelled: { label: 'Cancelled', color: 'bg-red-100 text-red-600'     },
};
const inp = 'w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20';

function Toast({ message, type, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-lg border ${type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
      {type === 'success' ? <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />}
      <p style={{ fontSize: '13px', fontWeight: 500 }}>{message}</p>
      <button onClick={onClose} className="ml-2 opacity-50 hover:opacity-100"><X className="w-4 h-4" /></button>
    </div>
  );
}

const emptyForm = {
  title: '', location: '', client: '', status: 'active',
  description: '', start_date: '', end_date: '',
  employees: [], materials: [],
};

function ProjectModal({ project, onClose, onSave, branches }) {
  const parseEmps = (raw) => {
    const arr = Array.isArray(raw) ? raw : (raw ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : []);
    return arr.map(e => (typeof e === 'object' && e !== null ? e : { id: null, name: String(e) }));
  };
  const parseMats = (raw) => {
    const arr = Array.isArray(raw) ? raw : (raw ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : []);
    return arr;
  };

  const [form, setForm] = useState(project ? {
    title: project.title || '', location: project.location || '', client: project.client || '',
    status: project.status || 'active', description: project.description || '',
    start_date: project.start_date || '', end_date: project.end_date || '',
    employees: parseEmps(project.employees),
    materials: parseMats(project.materials),
  } : { ...emptyForm });

  // Employee branch selector state
  const [empBranch, setEmpBranch]     = useState('');
  const [branchUsers, setBranchUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);

  // Material branch selector state
  const [matBranch, setMatBranch]     = useState('');
  const [matStocks, setMatStocks]     = useState([]);
  const [stocksLoading, setStocksLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError]           = useState('');

  const handle = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  // Fetch users when employee branch changes
  useEffect(() => {
    if (!empBranch) { setBranchUsers([]); return; }
    setUsersLoading(true);
    fetchBranchUsers(empBranch)
      .then(setBranchUsers).catch(() => setBranchUsers([]))
      .finally(() => setUsersLoading(false));
  }, [empBranch]);

  // Fetch stocks when material branch changes
  useEffect(() => {
    if (!matBranch) { setMatStocks([]); return; }
    setStocksLoading(true);
    fetchStocksByBranch(matBranch)
      .then(data => setMatStocks(data.filter(s => s.qty > 0)))
      .catch(() => setMatStocks([]))
      .finally(() => setStocksLoading(false));
  }, [matBranch]);

  // Employee helpers
  const isEmpSelected   = (uid) => uid != null && form.employees.some(e => e.id === uid);
  const toggleEmployee  = (user) => setForm(p => ({
    ...p,
    employees: p.employees.some(e => e.id === user.id)
      ? p.employees.filter(e => e.id !== user.id)
      : [...p.employees, { id: user.id, name: user.username }],
  }));
  const removeEmployee  = (i) => setForm(p => ({ ...p, employees: p.employees.filter((_, idx) => idx !== i) }));

  // Material helpers
  const isMatSelected   = (sid) => sid != null && form.materials.some(m => m.id === sid);
  const toggleMaterial  = (stock) => setForm(p => ({
    ...p,
    materials: p.materials.some(m => m.id === stock.id)
      ? p.materials.filter(m => m.id !== stock.id)
      : [...p.materials, { id: stock.id, name: stock.name, qty: '', unit: stock.unit || 'pcs', sku: stock.sku || '' }],
  }));
  const updateMatQty    = (i, qty) => setForm(p => ({ ...p, materials: p.materials.map((m, idx) => idx === i ? { ...m, qty } : m) }));
  const removeMaterial  = (i) => setForm(p => ({ ...p, materials: p.materials.filter((_, idx) => idx !== i) }));

  const submit = async () => {
    if (!form.title.trim())    return setError('Project title is required.');
    if (!form.location.trim()) return setError('Location is required.');
    setSubmitting(true);
    try { await onSave(form, project?.id); onClose(); }
    catch (err) { setError(err.message || 'Failed to save project.'); }
    finally { setSubmitting(false); }
  };

  const spinnerCls = 'w-5 h-5 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <div>
            <h2 className="text-slate-900" style={{ fontSize: '17px', fontWeight: 600 }}>{project ? 'Edit Project' : 'Add New Project'}</h2>
            <p className="text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>Fill in the project details below.</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"><X className="w-4 h-4" /></button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {error && (
            <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <p className="text-red-700" style={{ fontSize: '13px' }}>{error}</p>
            </div>
          )}

          {/* Title + Status */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Project Title <span className="text-red-500">*</span></label>
              <input name="title" value={form.title} onChange={handle} placeholder="e.g. SM Las Pinas Renovation" className={inp} style={{ fontSize: '14px' }} />
            </div>
            <div>
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Status</label>
              <select name="status" value={form.status} onChange={handle} className={inp} style={{ fontSize: '14px' }}>
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{STATUS_MAP[s]?.label || s}</option>)}
              </select>
            </div>
          </div>

          {/* Location + Client */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Location / Site <span className="text-red-500">*</span></label>
              <input name="location" value={form.location} onChange={handle} placeholder="e.g. Las Pinas, Metro Manila" className={inp} style={{ fontSize: '14px' }} />
            </div>
            <div>
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Client</label>
              <input name="client" value={form.client} onChange={handle} placeholder="Client company or person" className={inp} style={{ fontSize: '14px' }} />
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Start Date</label>
              <input name="start_date" value={form.start_date} onChange={handle} type="date" className={inp} style={{ fontSize: '14px' }} />
            </div>
            <div>
              <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>End Date</label>
              <input name="end_date" value={form.end_date} onChange={handle} type="date" className={inp} style={{ fontSize: '14px' }} />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Description</label>
            <textarea name="description" value={form.description} onChange={handle} rows={3} placeholder="Project scope, notes…" className={inp} style={{ fontSize: '13px', resize: 'none' }} />
          </div>

          {/* ── Assigned Employees ─────────────────────────────────────────── */}
          <div>
            <label className="block text-slate-700 mb-2" style={{ fontSize: '13px', fontWeight: 500 }}>
              <Users className="inline w-3.5 h-3.5 mr-1" /> Assigned Employees
            </label>

            <select value={empBranch} onChange={e => setEmpBranch(e.target.value)} className={inp} style={{ fontSize: '13px' }}>
              <option value="">— Select branch to load employees —</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.branch_name}{b.city ? ` · ${b.city}` : ''}</option>)}
            </select>

            {empBranch && (
              <div className="mt-2 border border-slate-200 rounded-lg overflow-hidden">
                {usersLoading ? (
                  <div className="flex items-center justify-center py-4"><span className={spinnerCls} /></div>
                ) : branchUsers.length === 0 ? (
                  <p className="px-3 py-3 text-slate-400 text-center" style={{ fontSize: '12px' }}>No active employees found in this branch.</p>
                ) : (
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-50">
                    {branchUsers.map(u => {
                      const selected = isEmpSelected(u.id);
                      return (
                        <button key={u.id} type="button" onClick={() => toggleEmployee(u)}
                          className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${selected ? 'bg-orange-50' : 'hover:bg-slate-50'}`}>
                          <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${selected ? 'bg-orange-500 border-orange-500' : 'border-slate-300'}`}>
                            {selected && <span className="text-white" style={{ fontSize: '9px', fontWeight: 700, lineHeight: 1 }}>✓</span>}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-slate-800 truncate" style={{ fontSize: '12px', fontWeight: 500 }}>{u.username}</p>
                            <p className="text-slate-400 truncate" style={{ fontSize: '11px' }}>{u.email} · {u.role}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {form.employees.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {form.employees.map((e, i) => (
                  <span key={`emp-${i}`} className="flex items-center gap-1.5 px-2.5 py-1 bg-orange-50 border border-orange-200 text-orange-700 rounded-full" style={{ fontSize: '12px' }}>
                    <HardHat className="w-3 h-3" />
                    {e.name}
                    <button type="button" onClick={() => removeEmployee(i)} className="opacity-50 hover:opacity-100"><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* ── Materials Deployed ─────────────────────────────────────────── */}
          <div>
            <label className="block text-slate-700 mb-2" style={{ fontSize: '13px', fontWeight: 500 }}>
              <Package className="inline w-3.5 h-3.5 mr-1" /> Materials Deployed
            </label>

            <select value={matBranch} onChange={e => setMatBranch(e.target.value)} className={inp} style={{ fontSize: '13px' }}>
              <option value="">— Select branch to load materials —</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.branch_name}{b.city ? ` · ${b.city}` : ''}</option>)}
            </select>

            {matBranch && (
              <div className="mt-2 border border-slate-200 rounded-lg overflow-hidden">
                {stocksLoading ? (
                  <div className="flex items-center justify-center py-4"><span className={spinnerCls} /></div>
                ) : matStocks.length === 0 ? (
                  <p className="px-3 py-3 text-slate-400 text-center" style={{ fontSize: '12px' }}>No available stock in this branch.</p>
                ) : (
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-50">
                    {matStocks.map(s => {
                      const selected = isMatSelected(s.id);
                      return (
                        <button key={s.id} type="button" onClick={() => toggleMaterial(s)}
                          className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${selected ? 'bg-orange-50' : 'hover:bg-slate-50'}`}>
                          <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${selected ? 'bg-orange-500 border-orange-500' : 'border-slate-300'}`}>
                            {selected && <span className="text-white" style={{ fontSize: '9px', fontWeight: 700, lineHeight: 1 }}>✓</span>}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-slate-800 truncate" style={{ fontSize: '12px', fontWeight: 500 }}>{s.name}</p>
                            <p className="text-slate-400 truncate" style={{ fontSize: '11px' }}>{s.sku || '—'} · Available: {s.qty} {s.unit || 'pcs'}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {form.materials.length > 0 && (
              <div className="space-y-1.5 mt-2">
                {form.materials.map((m, i) => (
                  <div key={`mat-${i}`} className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg">
                    <span className="flex-1 text-slate-700 truncate" style={{ fontSize: '13px' }}>{m.name}</span>
                    <input
                      type="number" min="0" placeholder="Qty"
                      value={m.qty ?? ''}
                      onChange={e => updateMatQty(i, e.target.value)}
                      className="w-20 px-2 py-1 bg-white border border-slate-200 rounded text-center outline-none focus:border-orange-400"
                      style={{ fontSize: '12px' }}
                    />
                    <span className="text-slate-400" style={{ fontSize: '11px', minWidth: '2rem' }}>{m.unit || 'pcs'}</span>
                    <button type="button" onClick={() => removeMaterial(i)} className="text-slate-300 hover:text-red-500 transition-colors">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3 px-6 pb-6">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors" style={{ fontSize: '13px', fontWeight: 500 }}>Cancel</button>
          <button onClick={submit} disabled={submitting} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white rounded-lg transition-colors" style={{ fontSize: '13px', fontWeight: 600 }}>
            {submitting ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : (project ? 'Save Changes' : 'Create Project')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProjectOverviewAdmin() {
  const [projects, setProjects]     = useState([]);
  const [branches, setBranches]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatus]   = useState('all');
  const [modal, setModal]           = useState(null); // null | { project? }
  const [expandedId, setExpandedId] = useState(null);
  const [toast, setToast]           = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const showToast = (msg, type = 'success') => setToast({ message: msg, type });

  const load = async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    try { const d = await fetchProjects(); setProjects(d); }
    catch { showToast('Failed to load projects.', 'error'); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => {
    load();
    fetchAllBranches().then(setBranches).catch(() => {});
  }, []);

  const handleSave = async (form, id) => {
    const payload = {
      ...form,
      employees: JSON.stringify(form.employees),
      materials: JSON.stringify(form.materials),
    };
    if (id) {
      const updated = await updateProject(id, payload);
      setProjects(p => p.map(pr => pr.id === id ? updated : pr));
      showToast('Project updated.');
    } else {
      const created = await createProject(payload);
      setProjects(p => [created, ...p]);
      showToast('Project created.');
    }
  };

  const handleDelete = async (project) => {
    if (!confirm(`Delete project "${project.title}"? This cannot be undone.`)) return;
    try {
      await deleteProject(project.id);
      setProjects(p => p.filter(pr => pr.id !== project.id));
      showToast('Project deleted.');
    } catch (err) { showToast(err.message || 'Failed to delete.', 'error'); }
  };

  const filtered = projects.filter(p => {
    const q = search.toLowerCase();
    return (p.title?.toLowerCase().includes(q) || p.location?.toLowerCase().includes(q) || p.client?.toLowerCase().includes(q))
      && (statusFilter === 'all' || p.status === statusFilter);
  });

  return (
    <div className="space-y-5">

      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-slate-900" style={{ fontSize: '22px', fontWeight: 600 }}>Project Management</h1>
          <p className="text-slate-500 mt-0.5" style={{ fontSize: '13px' }}>Manage all active and upcoming company projects.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => load(true)} disabled={refreshing}
            className="flex items-center gap-2 px-3 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors" style={{ fontSize: '13px' }}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={() => setModal({})}
            className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors" style={{ fontSize: '13px', fontWeight: 500 }}>
            <Plus className="w-4 h-4" /> New Project
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total',     value: projects.length,                                             color: 'bg-slate-100 text-slate-600'  },
          { label: 'Active',    value: projects.filter(p => ['active','ongoing'].includes(p.status)).length, color: 'bg-green-100 text-green-700'  },
          { label: 'Completed', value: projects.filter(p => p.status === 'completed').length,         color: 'bg-blue-100 text-blue-700'    },
          { label: 'On Hold',   value: projects.filter(p => p.status === 'on_hold').length,           color: 'bg-amber-100 text-amber-700'  },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border px-5 py-4 ${s.color} border-slate-200`}>
            <p className="text-slate-500 mb-1" style={{ fontSize: '12px' }}>{s.label}</p>
            <p className="font-bold text-inherit" style={{ fontSize: '28px' }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" placeholder="Search project, location, client…" value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 text-slate-700" style={{ fontSize: '13px' }} />
        </div>
        <select value={statusFilter} onChange={e => setStatus(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400" style={{ fontSize: '13px' }}>
          <option value="all">All Status</option>
          {Object.entries(STATUS_MAP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <p className="text-slate-400" style={{ fontSize: '12px' }}>{filtered.length} of {projects.length}</p>
      </div>

      {/* Project table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <span className="w-7 h-7 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center">
            <HardHat className="w-10 h-10 mx-auto mb-3 text-slate-200" />
            <p className="text-slate-400" style={{ fontSize: '14px' }}>
              {projects.length === 0 ? 'No projects yet. Click "New Project" to get started.' : 'No projects match your search.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {filtered.map(p => {
              const employees = Array.isArray(p.employees) ? p.employees : (p.employees ? JSON.parse(p.employees) : []);
              const materials = Array.isArray(p.materials) ? p.materials : (p.materials ? JSON.parse(p.materials) : []);
              const sm = STATUS_MAP[p.status] || { label: p.status, color: 'bg-slate-100 text-slate-600' };
              return (
                <>
                  <div key={p.id} className="px-5 py-4 flex items-center gap-4 hover:bg-slate-50/60 transition-colors">
                    {/* Main info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <p className="text-slate-800 font-semibold" style={{ fontSize: '14px' }}>{p.title}</p>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${sm.color}`}>{sm.label}</span>
                      </div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="flex items-center gap-1 text-slate-500" style={{ fontSize: '12px' }}>
                          <MapPin className="w-3 h-3 text-orange-400" />{p.location}
                        </span>
                        {p.client && <span className="flex items-center gap-1 text-slate-400" style={{ fontSize: '12px' }}><Building2 className="w-3 h-3" />{p.client}</span>}
                        <span className="flex items-center gap-1 text-slate-400" style={{ fontSize: '12px' }}><Users className="w-3 h-3" />{employees.length} employees</span>
                        <span className="flex items-center gap-1 text-slate-400" style={{ fontSize: '12px' }}><Package className="w-3 h-3" />{materials.length} materials</span>
                      </div>
                    </div>
                    {/* Dates */}
                    <div className="hidden sm:block text-right">
                      {p.start_date && <p className="text-slate-500" style={{ fontSize: '12px' }}>{formatDate(p.start_date)}</p>}
                      {p.end_date && <p className="text-slate-400" style={{ fontSize: '11px' }}>→ {formatDate(p.end_date)}</p>}
                    </div>
                    {/* Actions */}
                    <div className="flex items-center gap-1">
                      <button onClick={() => setExpandedId(expandedId === p.id ? null : p.id)}
                        className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-colors">
                        {expandedId === p.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                      <button onClick={() => setModal({ project: p })}
                        className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-colors">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(p)}
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {expandedId === p.id && (
                    <div key={`${p.id}-exp`} className="px-5 py-4 bg-slate-50 border-t border-slate-100 space-y-3">
                      {p.description && <p className="text-slate-600" style={{ fontSize: '13px' }}>{p.description}</p>}
                      {employees.length > 0 && (
                        <div>
                          <p className="text-slate-400 mb-1.5" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Employees</p>
                          <div className="flex flex-wrap gap-1.5">
                            {employees.map((e, i) => (
                              <span key={i} className="px-2.5 py-1 bg-white border border-slate-200 text-slate-700 rounded-full" style={{ fontSize: '12px' }}>
                                {typeof e === 'object' ? e.name : e}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {materials.length > 0 && (
                        <div>
                          <p className="text-slate-400 mb-1.5" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Materials</p>
                          <div className="grid gap-1.5 sm:grid-cols-2">
                            {materials.map((m, i) => (
                              <div key={i} className="flex items-center justify-between px-3 py-1.5 bg-white border border-slate-200 rounded-lg">
                                <span className="text-slate-700" style={{ fontSize: '12px' }}>{typeof m === 'object' ? m.name : m}</span>
                                {typeof m === 'object' && m.qty && <span className="text-slate-500 font-medium" style={{ fontSize: '11px' }}>{m.qty} {m.unit}</span>}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              );
            })}
          </div>
        )}
      </div>

      {modal && (
        <ProjectModal
          project={modal.project || null}
          onClose={() => setModal(null)}
          onSave={handleSave}
          branches={branches}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
