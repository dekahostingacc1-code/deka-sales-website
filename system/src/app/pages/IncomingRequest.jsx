import { useState, useEffect } from 'react';
import {
  Inbox, CheckCircle2, XCircle, Clock, AlertCircle, X,
  Building2, ChevronDown, Search, RefreshCw, Eye,
} from 'lucide-react';
import {
  fetchIncomingRequests,
  reviewIncomingRequest,
} from '../services/apiService';
import { formatDateTime } from '../services/dateUtils';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const MODULE_LABELS = {
  material_requests: 'Material Request',
  orders: 'Logistics (Incoming)',
  deliveries: 'Logistics (Incoming)',
  shipments: 'Logistics (Outgoing)',
  disbursements: 'Disbursement Fund',
  transactions: 'Accounting',
  invoices: 'Billing',
};

const MODULE_COLORS = {
  material_requests: 'bg-amber-100 text-amber-700',
  orders: 'bg-violet-100 text-violet-700',
  deliveries: 'bg-violet-100 text-violet-700',
  shipments: 'bg-blue-100 text-blue-700',
  disbursements: 'bg-teal-100 text-teal-700',
  transactions: 'bg-blue-100 text-blue-700',
  invoices: 'bg-green-100 text-green-700',
};

function StatusBadge({ status }) {
  const map = {
    pending:  'bg-amber-100 text-amber-700',
    approved: 'bg-green-100 text-green-700',
    rejected: 'bg-red-100 text-red-700',
  };
  const icons = {
    pending:  <Clock className="w-3 h-3" />,
    approved: <CheckCircle2 className="w-3 h-3" />,
    rejected: <XCircle className="w-3 h-3" />,
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${map[status] || 'bg-slate-100 text-slate-600'}`} style={{ fontSize: '12px', fontWeight: 500 }}>
      {icons[status]}
      {status ? status.charAt(0).toUpperCase() + status.slice(1) : '—'}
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

// ─── Detail Modal ─────────────────────────────────────────────────────────────
function DetailModal({ request, onClose, onReview }) {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isPending = request.status === 'pending';

  const handleReview = async (action) => {
    setSubmitting(true);
    try {
      await onReview(request.id, action, note);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const data = request.request_data || {};

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <div>
            <h2 className="text-slate-900" style={{ fontSize: '17px', fontWeight: 600 }}>Request Details</h2>
            <p className="text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>
              Submitted by <strong className="text-slate-600">{request.submitted_by || '—'}</strong> · {formatDateTime(request.created_at)}
            </p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* Module & Status */}
          <div className="flex items-center gap-3 flex-wrap">
            <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${MODULE_COLORS[request.module] || 'bg-slate-100 text-slate-600'}`}>
              {MODULE_LABELS[request.module] || request.module}
            </span>
            <StatusBadge status={request.status} />
            {request.branch_name && (
              <span className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-medium">
                <Building2 className="w-3 h-3" /> {request.branch_name}
              </span>
            )}
          </div>

          {/* Title / Ref */}
          {request.ref && (
            <div>
              <p className="text-slate-400 mb-0.5" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Reference</p>
              <p className="text-slate-800 font-medium" style={{ fontSize: '14px' }}>{request.ref}</p>
            </div>
          )}

          {/* Request data fields */}
          <div className="bg-slate-50 rounded-xl p-4 space-y-2">
            <p className="text-slate-400 mb-2" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Request Data</p>
            {Object.entries(data).filter(([k]) => !['branch_id','created_by_user_id'].includes(k)).map(([key, val]) => {
              // Arrays of objects (e.g. items) — render each element on its own line
              if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'object') {
                return (
                  <div key={key} className="flex gap-3">
                    <span className="text-slate-400 min-w-28 capitalize flex-shrink-0" style={{ fontSize: '12px' }}>{key.replace(/_/g, ' ')}</span>
                    <ul className="flex-1 space-y-0.5">
                      {val.map((item, i) => {
                        const name = item.name || item.description || item.label || `Item ${i + 1}`;
                        const qty  = item.qty  ?? item.quantity ?? null;
                        const unit = item.unit || '';
                        return (
                          <li key={i} className="text-slate-700" style={{ fontSize: '12px' }}>
                            {name}{qty != null ? ` — ${qty}${unit ? ` ${unit}` : ''}` : ''}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              }
              // Primitive values (string, number, bool, empty array)
              const display = Array.isArray(val)
                ? (val.length === 0 ? '—' : val.join(', '))
                : (val !== null && val !== '' ? String(val) : '—');
              return (
                <div key={key} className="flex gap-3">
                  <span className="text-slate-400 min-w-28 capitalize" style={{ fontSize: '12px' }}>{key.replace(/_/g, ' ')}</span>
                  <span className="text-slate-700 flex-1 break-all" style={{ fontSize: '12px' }}>{display}</span>
                </div>
              );
            })}
          </div>

          {/* Reviewer note if already reviewed */}
          {!isPending && request.review_note && (
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-slate-400 mb-1" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Reviewer Note</p>
              <p className="text-slate-700" style={{ fontSize: '13px' }}>{request.review_note}</p>
            </div>
          )}

          {/* Action area for pending */}
          {isPending && (
            <>
              <div>
                <label className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Note (optional)</label>
                <textarea
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Add a note for the requester…"
                  rows={3}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 outline-none resize-none transition-colors focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                  style={{ fontSize: '13px' }}
                />
              </div>
              <div className="flex gap-3 pt-1">
                <button
                  onClick={() => handleReview('rejected')}
                  disabled={submitting}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-red-200 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                  style={{ fontSize: '13px', fontWeight: 500 }}
                >
                  <XCircle className="w-4 h-4" /> Reject
                </button>
                <button
                  onClick={() => handleReview('approved')}
                  disabled={submitting}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors disabled:opacity-50"
                  style={{ fontSize: '13px', fontWeight: 600 }}
                >
                  {submitting
                    ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    : <><CheckCircle2 className="w-4 h-4" /> Approve</>}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export function IncomingRequest() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState(null);
  const [selected, setSelected] = useState(null);

  const [tab, setTab] = useState('pending');
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');

  const showToast = (message, type = 'success') => setToast({ message, type });

  const load = async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    try {
      const data = await fetchIncomingRequests();
      setRequests(data);
    } catch {
      showToast('Failed to load incoming requests.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleReview = async (id, action, note) => {
    try {
      await reviewIncomingRequest(id, action, note);
      showToast(`Request ${action === 'approved' ? 'approved' : 'rejected'} successfully.`);
      load(true);
    } catch (err) {
      showToast(err.message || 'Failed to review request.', 'error');
      throw err;
    }
  };

  const pending  = requests.filter(r => r.status === 'pending');
  const reviewed = requests.filter(r => r.status !== 'pending');

  const displayed = (tab === 'pending' ? pending : reviewed).filter(r => {
    const matchSearch = search === '' ||
      (r.ref || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.submitted_by || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.branch_name || '').toLowerCase().includes(search.toLowerCase());
    const matchModule = moduleFilter === 'all' || r.module === moduleFilter;
    return matchSearch && matchModule;
  });

  const modules = [...new Set(requests.map(r => r.module))];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
          <p className="text-slate-500" style={{ fontSize: '14px' }}>Loading requests…</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Page header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-slate-900" style={{ fontSize: '22px', fontWeight: 600 }}>Incoming Requests</h1>
          <p className="text-slate-500 mt-0.5" style={{ fontSize: '13px' }}>
            Review and approve or reject transactions submitted by employees.
          </p>
        </div>
        <button
          onClick={() => load(true)}
          disabled={refreshing}
          className="flex items-center gap-2 px-3 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors"
          style={{ fontSize: '13px' }}
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Pending Review', value: pending.length, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
          { label: 'Approved', value: requests.filter(r => r.status === 'approved').length, color: 'text-green-600', bg: 'bg-green-50 border-green-200' },
          { label: 'Rejected', value: requests.filter(r => r.status === 'rejected').length, color: 'text-red-500', bg: 'bg-red-50 border-red-200' },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border px-5 py-4 ${s.bg}`}>
            <p className="text-slate-500 mb-1" style={{ fontSize: '12px' }}>{s.label}</p>
            <p className={`font-semibold ${s.color}`} style={{ fontSize: '28px' }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs + Filters */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100 flex-wrap gap-3">
          {/* Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1">
            {[
              { key: 'pending', label: 'Pending', count: pending.length },
              { key: 'reviewed', label: 'Reviewed', count: reviewed.length },
            ].map(t => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-md transition-colors ${tab === t.key ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                style={{ fontSize: '13px', fontWeight: 500 }}
              >
                {t.label}
                <span className={`px-1.5 py-0.5 rounded-full text-xs font-semibold ${tab === t.key ? 'bg-orange-100 text-orange-600' : 'bg-slate-200 text-slate-500'}`}>
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search ref, employee, branch…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                style={{ fontSize: '12px', width: '220px' }}
              />
            </div>
            <select
              value={moduleFilter}
              onChange={e => setModuleFilter(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-700 outline-none focus:border-orange-500 bg-white"
              style={{ fontSize: '12px' }}
            >
              <option value="all">All Modules</option>
              {modules.map(m => (
                <option key={m} value={m}>{MODULE_LABELS[m] || m}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                {['Reference', 'Module', 'Branch', 'Submitted By', 'Submitted At', 'Status', 'Action'].map(h => (
                  <th key={h} className="px-5 py-3 text-left text-slate-500 whitespace-nowrap" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayed.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center">
                    <Inbox className="w-10 h-10 mx-auto mb-3 text-slate-200" />
                    <p className="text-slate-400" style={{ fontSize: '14px' }}>
                      {tab === 'pending' ? 'No pending requests.' : 'No reviewed requests yet.'}
                    </p>
                    {tab === 'pending' && (
                      <p className="text-slate-300 mt-1" style={{ fontSize: '12px' }}>
                        When employees submit transactions, they will appear here for approval.
                      </p>
                    )}
                  </td>
                </tr>
              ) : displayed.map((req, i) => (
                <tr key={req.id} className={`border-b border-slate-50 hover:bg-slate-50/60 transition-colors ${i % 2 === 0 ? '' : 'bg-slate-50/30'}`}>
                  <td className="px-5 py-3.5">
                    <span className="text-slate-800 font-medium" style={{ fontSize: '13px' }}>{req.ref || `#${req.id}`}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${MODULE_COLORS[req.module] || 'bg-slate-100 text-slate-600'}`}>
                      {MODULE_LABELS[req.module] || req.module}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-1.5 text-slate-600" style={{ fontSize: '13px' }}>
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      {req.branch_name || '—'}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600" style={{ fontSize: '13px' }}>{req.submitted_by || '—'}</td>
                  <td className="px-5 py-3.5 text-slate-400 whitespace-nowrap" style={{ fontSize: '12px' }}>{formatDateTime(req.created_at)}</td>
                  <td className="px-5 py-3.5"><StatusBadge status={req.status} /></td>
                  <td className="px-5 py-3.5">
                    <button
                      onClick={() => setSelected(req)}
                      className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-600 hover:border-orange-300 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                      style={{ fontSize: '12px', fontWeight: 500 }}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {req.status === 'pending' ? 'Review' : 'View'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      {selected && (
        <DetailModal
          request={selected}
          onClose={() => setSelected(null)}
          onReview={handleReview}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
