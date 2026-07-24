import { useState, useEffect } from 'react';
import {
  Users, Plus, X, Search, Edit2, ShieldOff, KeyRound,
  AlertCircle, CheckCircle2, User, ShieldCheck,
} from 'lucide-react';
import {
  fetchUsers, fetchRoles, fetchBranches,
  createUser, updateUser, deactivateUser, resetPassword,
} from '../services/userService';
import { formatDate } from '../services/dateUtils';

// ─── Status Badge ─────────────────────────────────────────────────────────────
function StatusBadge({ active }) {
  return active ? (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-100 text-green-700" style={{ fontSize: '12px', fontWeight: 500 }}>
      <span className="w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0" />Active
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-500" style={{ fontSize: '12px', fontWeight: 500 }}>
      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 flex-shrink-0" />Inactive
    </span>
  );
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ message, type, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);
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

// ─── Field ────────────────────────────────────────────────────────────────────
function Field({ label, children, required }) {
  return (
    <div>
      <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputCls = 'w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 disabled:bg-slate-50 disabled:text-slate-400';

const emptyForm = {
  username: '', email: '', password: '',
  role_id: '', branch_ids: [], is_active: true,
};

// ─── Main component ───────────────────────────────────────────────────────────
export function UserManagement() {
  const currentUser = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();
  const isAccounting = currentUser.role === 'accounting';

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [toast, setToast] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPw, setResetPw] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const showToast = (message, type = 'success') => setToast({ message, type });

  useEffect(() => {
    (async () => {
      try {
        const [u, r, b] = await Promise.all([fetchUsers(), fetchRoles(), fetchBranches()]);
        setUsers(u); setRoles(r); setBranches(b);
      } catch {
        showToast('Failed to load data. Check your connection.', 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleField = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(p => ({ ...p, [name]: type === 'checkbox' ? checked : value }));
    setFormErrors(p => ({ ...p, [name]: '' }));
  };

  const toggleBranch = (id) => {
    const numId = Number(id);
    setForm(p => ({
      ...p,
      branch_ids: p.branch_ids.includes(numId)
        ? p.branch_ids.filter(b => b !== numId)
        : [...p.branch_ids, numId],
    }));
  };

  const validate = () => {
    const errs = {};
    if (!form.username.trim()) errs.username = 'Username is required.';
    if (!form.email.trim()) errs.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Enter a valid email.';
    if (!editTarget && !form.password.trim()) errs.password = 'Temporary password is required.';
    if (!form.role_id) errs.role_id = 'Please select a role.';
    if (form.branch_ids.length === 0) errs.branch_ids = 'Select at least one branch.';
    return errs;
  };

  const openCreate = () => { setEditTarget(null); setForm(emptyForm); setFormErrors({}); setShowForm(true); };
  const openEdit = (user) => {
    setEditTarget(user);
    setForm({ username: user.username, email: user.email, password: '', role_id: String(user.role_id), branch_ids: user.branch_ids || [], is_active: user.is_active });
    setFormErrors({});
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setFormErrors(errs); return; }
    setSubmitting(true);
    try {
      if (editTarget) {
        const updated = await updateUser(editTarget.id, { username: form.username, email: form.email, role_id: Number(form.role_id), branch_ids: form.branch_ids, is_active: form.is_active });
        setUsers(p => p.map(u => u.id === updated.id ? updated : u));
        showToast('User updated successfully.');
      } else {
        const created = await createUser({ username: form.username, email: form.email, password: form.password, role_id: Number(form.role_id), branch_ids: form.branch_ids, is_active: form.is_active });
        setUsers(p => [created, ...p]);
        showToast('User created successfully.');
      }
      setShowForm(false);
    } catch (err) {
      showToast(err.message || 'Failed to save user.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async (user) => {
    if (!confirm(`Deactivate account for ${user.username}?`)) return;
    try {
      await deactivateUser(user.id);
      setUsers(p => p.map(u => u.id === user.id ? { ...u, is_active: false } : u));
      showToast(`${user.username} has been deactivated.`);
    } catch (err) { showToast(err.message || 'Failed to deactivate user.', 'error'); }
  };

  const handleResetPassword = async () => {
    if (!resetPw.trim()) return;
    setResetLoading(true);
    try {
      await resetPassword(resetTarget.id, resetPw);
      showToast(`Password reset for ${resetTarget.username}.`);
      setResetTarget(null); setResetPw('');
    } catch (err) { showToast(err.message || 'Failed to reset password.', 'error'); }
    finally { setResetLoading(false); }
  };

  const filtered = users.filter(u => {
    const matchSearch = u.username.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
    const matchRole = roleFilter === 'all' || String(u.role_id) === roleFilter;
    const matchStatus = statusFilter === 'all' || (statusFilter === 'active' ? u.is_active : !u.is_active);
    return matchSearch && matchRole && matchStatus;
  });

  const getRoleName = (id) => roles.find(r => r.id === id)?.role_name || '—';
  const getBranchNames = (ids = []) => ids.map(id => branches.find(b => b.id === id)?.branch_name).filter(Boolean).join(', ') || '—';

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
          <p className="text-slate-500" style={{ fontSize: '14px' }}>Loading…</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Page header */}
      <div className="flex items-start justify-between mb-7">
        <div>
          <h1 className="text-slate-900" style={{ fontSize: '22px', fontWeight: 600 }}>Account Management</h1>
          <p className="text-slate-500 mt-0.5" style={{ fontSize: '13px' }}>
            Manage employee accounts, roles, and branch access.
          </p>
        </div>
        {!isAccounting && (
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors flex-shrink-0"
          style={{ fontSize: '13px', fontWeight: 600 }}
        >
          <Plus className="w-4 h-4" /> New User
        </button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-7">
        {[
          { label: 'Total Users', value: users.length, color: 'text-slate-900' },
          { label: 'Active', value: users.filter(u => u.is_active).length, color: 'text-green-600' },
          { label: 'Inactive', value: users.filter(u => !u.is_active).length, color: 'text-slate-400' },
          { label: 'Roles', value: roles.length, color: 'text-orange-500' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-200 px-5 py-4">
            <p className="text-slate-400 mb-1" style={{ fontSize: '12px' }}>{s.label}</p>
            <p className={`${s.color} font-semibold`} style={{ fontSize: '24px' }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" placeholder="Search username or email…" value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
            style={{ fontSize: '13px' }} />
        </div>
        <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-700 outline-none focus:border-orange-500 bg-white" style={{ fontSize: '13px' }}>
          <option value="all">All Roles</option>
          {roles.map(r => <option key={r.id} value={String(r.id)}>{r.role_name}</option>)}
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-700 outline-none focus:border-orange-500 bg-white" style={{ fontSize: '13px' }}>
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <p className="text-slate-400 ml-auto" style={{ fontSize: '12px' }}>{filtered.length} of {users.length} users</p>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                {['Username','Email','Role','Branch Access','Status','Created','Actions'].map(h => (
                  <th key={h} className="px-5 py-3.5 text-left text-slate-500 whitespace-nowrap" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400" style={{ fontSize: '14px' }}>
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />No users found.
                  </td>
                </tr>
              ) : filtered.map((user, i) => (
                <tr key={user.id} className={`border-b border-slate-50 hover:bg-slate-50/60 transition-colors ${i % 2 === 0 ? '' : 'bg-slate-50/30'}`}>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                        <User className="w-3.5 h-3.5 text-orange-500" />
                      </div>
                      <span className="text-slate-800" style={{ fontSize: '13px', fontWeight: 500 }}>{user.username}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600" style={{ fontSize: '13px' }}>{user.email}</td>
                  <td className="px-5 py-3.5">
                    <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full" style={{ fontSize: '12px', fontWeight: 500 }}>{getRoleName(user.role_id)}</span>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600" style={{ fontSize: '12px', maxWidth: '180px' }}>
                    <span className="line-clamp-2">{getBranchNames(user.branch_ids)}</span>
                  </td>
                  <td className="px-5 py-3.5"><StatusBadge active={user.is_active} /></td>
                  <td className="px-5 py-3.5 text-slate-400 whitespace-nowrap" style={{ fontSize: '12px' }}>
                    {formatDate(user.created_at)}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(user)} disabled={isAccounting} className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                       title={isAccounting ? 'Admin only' : 'Edit user'}>
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => { setResetTarget(user); setResetPw(''); }} disabled={isAccounting} className="p-1.5 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                      title={isAccounting ? 'Admin only' : 'Reset password'}>
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                      {user.is_active && (
                        <button onClick={() => handleDeactivate(user)} disabled={isAccounting} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent" title={isAccounting ? 'Admin only' : 'Deactivate user'}>
                          <ShieldOff className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Create / Edit Modal ──────────────────────────────────────────────── */}
      {showForm && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowForm(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
              <div>
                <h2 className="text-slate-900" style={{ fontSize: '17px', fontWeight: 600 }}>
                  {editTarget ? 'Edit User' : 'Create New User'}
                </h2>
                <p className="text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>
                  {editTarget ? `Editing account for ${editTarget.username}` : 'Fill in the details to create an employee account.'}
                </p>
              </div>
              <button onClick={() => setShowForm(false)} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5">
              <Field label="Username" required>
                <input name="username" value={form.username} onChange={handleField} placeholder="e.g. jdelacruz" className={inputCls} style={{ fontSize: '14px' }} />
                {formErrors.username && <p className="text-red-500 mt-1" style={{ fontSize: '12px' }}>{formErrors.username}</p>}
              </Field>
              <Field label="Email" required>
                <input name="email" type="email" value={form.email} onChange={handleField} placeholder="employee@dekasales.com" className={inputCls} style={{ fontSize: '14px' }} />
                {formErrors.email && <p className="text-red-500 mt-1" style={{ fontSize: '12px' }}>{formErrors.email}</p>}
              </Field>
              {!editTarget && (
                <Field label="Temporary Password" required>
                  <input name="password" type="password" value={form.password} onChange={handleField} placeholder="Minimum 8 characters" className={inputCls} style={{ fontSize: '14px' }} />
                  {formErrors.password && <p className="text-red-500 mt-1" style={{ fontSize: '12px' }}>{formErrors.password}</p>}
                  <p className="text-slate-400 mt-1" style={{ fontSize: '11px' }}>Employee should change this on first login.</p>
                </Field>
              )}
              <Field label="Role" required>
                <select name="role_id" value={form.role_id} onChange={handleField} className={inputCls} style={{ fontSize: '14px' }}>
                  <option value="">Select a role…</option>
                  {roles.map(r => <option key={r.id} value={r.id}>{r.role_name}</option>)}
                </select>
                {formErrors.role_id && <p className="text-red-500 mt-1" style={{ fontSize: '12px' }}>{formErrors.role_id}</p>}
              </Field>
              <Field label="Branch Access" required>
                <div className="border border-slate-200 rounded-lg p-3 max-h-40 overflow-y-auto space-y-2">
                  {branches.map(b => (
                    <label key={b.id} className="flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 rounded px-1 py-0.5">
                      <input type="checkbox" checked={form.branch_ids.includes(Number(b.id))} onChange={() => toggleBranch(b.id)}
                        className="w-4 h-4 border-slate-300 accent-orange-500" />
                      <span className="text-slate-700 flex-1" style={{ fontSize: '13px' }}>{b.branch_name}</span>
                      <span className="text-slate-400" style={{ fontSize: '11px' }}>{b.branch_code}</span>
                    </label>
                  ))}
                  {branches.length === 0 && <p className="text-slate-400 text-center py-2" style={{ fontSize: '12px' }}>No branches found.</p>}
                </div>
                {formErrors.branch_ids && <p className="text-red-500 mt-1" style={{ fontSize: '12px' }}>{formErrors.branch_ids}</p>}
              </Field>
              <div className="flex items-center justify-between gap-4 py-3 px-4 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex-1 min-w-0">
                  <p className="text-slate-700" style={{ fontSize: '13px', fontWeight: 500 }}>Account Status</p>
                  <p className="text-slate-400" style={{ fontSize: '11px' }}>Inactive accounts cannot log in.</p>
                </div>
                <button type="button" onClick={() => setForm(p => ({ ...p, is_active: !p.is_active }))}
                  className={`relative flex-shrink-0 w-11 h-6 rounded-full transition-colors ${form.is_active ? 'bg-orange-500' : 'bg-slate-300'}`}>
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.is_active ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white rounded-lg transition-colors" style={{ fontSize: '13px', fontWeight: 600 }}>
                  {submitting ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Saving…</> : (editTarget ? 'Save Changes' : 'Create User')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Reset Password Modal ─────────────────────────────────────────────── */}
      {resetTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setResetTarget(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-slate-900" style={{ fontSize: '16px', fontWeight: 600 }}>Reset Password</h2>
              <button onClick={() => setResetTarget(null)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-slate-500 mb-4" style={{ fontSize: '13px' }}>
              Set a new temporary password for <strong className="text-slate-700">{resetTarget.username}</strong>.
            </p>
            <input type="password" placeholder="New temporary password" value={resetPw} onChange={e => setResetPw(e.target.value)}
              className={`${inputCls} mb-4`} style={{ fontSize: '14px' }} />
            <div className="flex gap-3">
              <button onClick={() => setResetTarget(null)} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors" style={{ fontSize: '13px', fontWeight: 500 }}>Cancel</button>
              <button onClick={handleResetPassword} disabled={resetLoading || !resetPw.trim()} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white rounded-lg transition-colors" style={{ fontSize: '13px', fontWeight: 600 }}>
                {resetLoading ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : 'Reset'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
