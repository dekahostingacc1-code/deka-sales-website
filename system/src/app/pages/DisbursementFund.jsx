import { useState, useEffect } from 'react';
import {
  Search, X, Wallet, TrendingDown, Clock, CheckCircle2,
  AlertCircle, Pencil, ChevronDown, ChevronRight,
  Banknote, CreditCard, Building2, XCircle,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { EditRequestModal } from '../components/EditRequestModal';
import { FinanceNav } from '../components/FinanceNav';
import {
  fetchDisbursements, createDisbursement, updateDisbursement,
  fetchMaterialRequests,
} from '../services/apiService';
import { formatDate } from '../services/dateUtils';

// ── Constants ─────────────────────────────────────────────────────────────────

const DISBURSEMENT_FIELDS = [
  { key: 'ref', label: 'Ref #' },
  { key: 'requested_by', label: 'Requested By' },
  { key: 'dept', label: 'Department', type: 'select', options: ['Production','Maintenance','Engineering','Procurement','Logistics','Administration'].map(v => ({ value: v, label: v })) },
  { key: 'purpose', label: 'Purpose', wide: true },
  { key: 'amount', label: 'Amount', type: 'number' },
  { key: 'date_requested', label: 'Date Requested', type: 'date' },
  { key: 'date_disbursed', label: 'Date Disbursed', type: 'date' },
  { key: 'category', label: 'Category', type: 'select', options: ['Procurement','Maintenance','Operations','Admin','Logistics','Utilities','Other'].map(v => ({ value: v, label: v })) },
  { key: 'status', label: 'Status', type: 'select', options: ['pending','approved','disbursed','rejected'].map(v => ({ value: v, label: v })) },
  { key: 'account', label: 'Account' },
];

const categories = ['Procurement', 'Maintenance', 'Operations', 'Admin', 'Logistics', 'Utilities', 'Other'];
const formatRp   = (v) => `Php ${Number(v || 0).toLocaleString('en-PH')}`;

// ── Payment Info display ──────────────────────────────────────────────────────

function PaymentInfo({ record }) {
  const mode    = record.payment_mode;
  const details = record.payment_details || {};

  if (!mode) return <span className="text-slate-300" style={{ fontSize: '12px' }}>—</span>;

  return (
    <div className="space-y-1">
      {mode === 'cash' && (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-100 text-green-700 rounded-full font-medium" style={{ fontSize: '12px' }}>
          <Banknote className="w-3 h-3" /> Cash on Hand
        </span>
      )}
      {mode === 'gcash' && (
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-100 text-blue-700 rounded-full font-medium" style={{ fontSize: '12px' }}>
            <CreditCard className="w-3 h-3" /> GCash
          </span>
          {details.gcash_number && (
            <div className="mt-1.5 text-slate-600 space-y-0.5" style={{ fontSize: '12px' }}>
              <p><span className="text-slate-400">Number:</span> {details.gcash_number}</p>
              <p><span className="text-slate-400">Recipient:</span> {details.gcash_recipient}</p>
            </div>
          )}
        </div>
      )}
      {mode === 'bank' && (
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-violet-100 text-violet-700 rounded-full font-medium" style={{ fontSize: '12px' }}>
            <Building2 className="w-3 h-3" /> Bank Transfer
          </span>
          {details.bank_name && (
            <div className="mt-1.5 text-slate-600 space-y-0.5" style={{ fontSize: '12px' }}>
              <p><span className="text-slate-400">Bank:</span> {details.bank_name}</p>
              <p><span className="text-slate-400">Account Name:</span> {details.account_name}</p>
              <p><span className="text-slate-400">Account #:</span> {details.account_number}</p>
              <p><span className="text-slate-400">Branch:</span> {details.branch_address}</p>
            </div>
          )}
        </div>
      )}
      {mode !== 'cash' && record.terms_accepted != null && (
        <span className={`inline-block px-2 py-0.5 rounded-full font-medium mt-1 ${record.terms_accepted ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}
          style={{ fontSize: '11px' }}>
          {record.terms_accepted ? '✓ Terms accepted' : '⚠ Terms not confirmed'}
        </span>
      )}
    </div>
  );
}

// ── Disburse Modal (accounting role only) ────────────────────────────────────

function DisburseModal({ record, onClose, onSave }) {
  const [action, setAction]       = useState(''); // 'disburse' | 'reject'
  const [note, setNote]           = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]         = useState('');

  const handleSubmit = async () => {
    if (!action) return setError('Please choose to Disburse or Reject.');
    setSubmitting(true);
    setError('');
    try {
      const newStatus  = action === 'disburse' ? 'disbursed' : 'rejected';
      const updateData = {
        ...record,
        status:        newStatus,
        date_disbursed: action === 'disburse' ? new Date().toISOString().slice(0, 10) : record.date_disbursed,
      };
      const updated = await updateDisbursement(record.id, updateData);
      onSave(updated);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to process disbursement.');
    } finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto">

        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-slate-800 font-semibold" style={{ fontSize: '16px' }}>Disburse Fund</h3>
            <p className="text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>{record.ref} · {record.requested_by}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {error && (
            <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <p className="text-red-700" style={{ fontSize: '13px' }}>{error}</p>
            </div>
          )}

          {/* Summary */}
          <div className="bg-slate-50 rounded-xl p-4 space-y-2">
            <p className="text-slate-500 uppercase font-semibold" style={{ fontSize: '10px', letterSpacing: '0.06em' }}>Request Summary</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              {[
                ['Amount',    formatRp(record.amount)],
                ['Purpose',   record.purpose],
                ['Dept',      record.dept],
                ['Category',  record.category],
                ['Date Req.', formatDate(record.date_requested)],
              ].map(([label, val]) => (
                <div key={label}>
                  <p className="text-slate-400" style={{ fontSize: '11px' }}>{label}</p>
                  <p className="text-slate-700 font-medium" style={{ fontSize: '13px' }}>{val || '—'}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Payment method info */}
          <div className="bg-slate-50 rounded-xl p-4">
            <p className="text-slate-500 uppercase font-semibold mb-3" style={{ fontSize: '10px', letterSpacing: '0.06em' }}>Payment Method</p>
            <PaymentInfo record={record} />
          </div>

          {/* Action selector */}
          <div>
            <p className="text-slate-600 font-medium mb-3" style={{ fontSize: '13px' }}>Action</p>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setAction('disburse')}
                className={`flex flex-col items-center gap-2 py-4 rounded-xl border-2 transition-all ${action === 'disburse' ? 'border-green-500 bg-green-50' : 'border-slate-200 hover:border-slate-300'}`}>
                <CheckCircle2 className={`w-6 h-6 ${action === 'disburse' ? 'text-green-600' : 'text-slate-400'}`} />
                <span className={`font-semibold ${action === 'disburse' ? 'text-green-700' : 'text-slate-700'}`} style={{ fontSize: '13px' }}>Disburse</span>
                <span className="text-slate-400" style={{ fontSize: '11px' }}>Approve and release funds</span>
              </button>
              <button onClick={() => setAction('reject')}
                className={`flex flex-col items-center gap-2 py-4 rounded-xl border-2 transition-all ${action === 'reject' ? 'border-red-500 bg-red-50' : 'border-slate-200 hover:border-slate-300'}`}>
                <XCircle className={`w-6 h-6 ${action === 'reject' ? 'text-red-500' : 'text-slate-400'}`} />
                <span className={`font-semibold ${action === 'reject' ? 'text-red-600' : 'text-slate-700'}`} style={{ fontSize: '13px' }}>Reject</span>
                <span className="text-slate-400" style={{ fontSize: '11px' }}>Decline this request</span>
              </button>
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>Note (optional)</label>
            <textarea value={note} onChange={e => setNote(e.target.value)} rows={2}
              placeholder="Reason or remarks…"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50 resize-none text-slate-800"
              style={{ fontSize: '13px' }} />
          </div>
        </div>

        <div className="flex justify-end gap-3 px-6 pb-6">
          <button onClick={onClose}
            className="px-5 py-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            style={{ fontSize: '13px' }}>Cancel</button>
          <button onClick={handleSubmit} disabled={submitting || !action}
            className={`px-5 py-2.5 rounded-lg disabled:opacity-50 text-white flex items-center gap-2 transition-colors ${action === 'reject' ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'}`}
            style={{ fontSize: '13px', fontWeight: 500 }}>
            {submitting && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
            {action === 'reject' ? 'Confirm Rejection' : 'Confirm Disbursement'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export function DisbursementFund() {
  const [disbursements, setDisbursements]   = useState([]);
  const [materialRequests, setMaterialRequests] = useState([]);
  const [loading, setLoading]               = useState(true);
  const [search, setSearch]                 = useState('');
  const [statusFilter, setStatusFilter]     = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [editRecord, setEditRecord]         = useState(null);
  const [disburseRecord, setDisburseRecord] = useState(null);
  const [expandedId, setExpandedId]         = useState(null);

  const currentUser  = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();
  const isAdmin      = currentUser.role === 'admin';
  // Only the accounting role may disburse or edit disbursement records.
  // Admin can view all records but has no action buttons.
  const canDisburse  = currentUser.role === 'accounting';

  useEffect(() => {
    const loads = [fetchDisbursements()];
    // Staff: also load their own material requests to find payment info
    loads.push(fetchMaterialRequests());
    Promise.allSettled(loads).then(([d, mr]) => {
      if (d.status  === 'fulfilled') setDisbursements(d.value);
      if (mr.status === 'fulfilled') setMaterialRequests(mr.value);
      setLoading(false);
    });
  }, []);

  // Match a disbursement to its material request (for payment info)
  const getPaymentInfo = (disbursement) => {
    const mr = materialRequests.find(r => r.ref === disbursement.ref);
    if (!mr) return disbursement;
    return {
      ...disbursement,
      payment_mode:    mr.payment_mode,
      payment_details: mr.payment_details,
      terms_accepted:  mr.terms_accepted,
    };
  };

  const handleSaved = (updated) => {
    setDisbursements(p => p.map(d => d.id === updated.id ? { ...d, ...updated } : d));
  };

  // Admin and accounting see all records; staff see only their own (unchanged)
  const visibleDisbursements = (isAdmin || canDisburse)
    ? disbursements
    : disbursements.filter(d =>
        d.requested_by?.toLowerCase().includes((currentUser.username || '').toLowerCase()) ||
        d.creator_username?.toLowerCase() === (currentUser.username || '').toLowerCase()
      );

  const filtered = visibleDisbursements.filter(d => {
    const q = search.toLowerCase();
    return (d.ref?.toLowerCase().includes(q) || d.requested_by?.toLowerCase().includes(q) || d.purpose?.toLowerCase().includes(q))
      && (statusFilter === 'all' || d.status === statusFilter)
      && (categoryFilter === 'all' || d.category === categoryFilter);
  });

  const totalDisbursed = disbursements.filter(d => d.status === 'disbursed').reduce((s, d) => s + Number(d.amount), 0);
  const totalPending   = disbursements.filter(d => d.status === 'pending').reduce((s, d) => s + Number(d.amount), 0);

  return (
    <div className="space-y-5">

      {/* Finance Nav */}
      <FinanceNav active="disbursement" />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Records',   value: visibleDisbursements.length,                                     sub: 'All disbursements',  icon: Wallet,       color: 'bg-teal-100 text-teal-600'   },
          { label: 'Total Disbursed', value: formatRp(totalDisbursed),                                        sub: 'Completed',          icon: CheckCircle2, color: 'bg-green-100 text-green-600'  },
          { label: 'Pending Amount',  value: formatRp(totalPending),                                          sub: 'Awaiting approval',  icon: Clock,        color: 'bg-amber-100 text-amber-600'  },
          { label: 'Disbursed Count', value: disbursements.filter(d => d.status === 'disbursed').length,      sub: 'Completed count',    icon: TrendingDown, color: 'bg-blue-100 text-blue-600'   },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${s.color}`}>
              <s.icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-slate-800 font-semibold truncate" style={{ fontSize: typeof s.value === 'string' && s.value.length > 10 ? '13px' : '20px' }}>{s.value}</p>
              <p className="text-slate-400" style={{ fontSize: '11px' }}>{s.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar — NO New Disbursement button for staff */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" placeholder="Search ref, requester, purpose…" value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 text-slate-700"
            style={{ fontSize: '13px' }} />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400" style={{ fontSize: '13px' }}>
          <option value="all">All Status</option>
          {['pending','disbursed','rejected'].map(v => <option key={v} value={v}>{v.charAt(0).toUpperCase() + v.slice(1)}</option>)}
        </select>
        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400" style={{ fontSize: '13px' }}>
          <option value="all">All Categories</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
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
                  {['Ref #','Requested By','Branch','Dept','Purpose','Amount','Date Req.','Payment Method','Category','Status','Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-slate-500 whitespace-nowrap"
                      style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={11} className="px-4 py-12 text-center text-slate-300" style={{ fontSize: '14px' }}>No disbursements found.</td></tr>
                ) : filtered.map(d => {
                  const enriched = getPaymentInfo(d);
                  return (
                    <>
                      <tr key={d.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3 text-orange-500 font-medium" style={{ fontSize: '13px' }}>{d.ref}</td>
                        <td className="px-4 py-3 text-slate-700" style={{ fontSize: '13px' }}>{d.requested_by}</td>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '13px' }}>{d.branch_name || '—'}</td>
                        <td className="px-4 py-3 text-slate-500" style={{ fontSize: '13px' }}>{d.dept}</td>
                        <td className="px-4 py-3 text-slate-600 max-w-xs truncate" style={{ fontSize: '13px' }}>{d.purpose}</td>
                        <td className="px-4 py-3 text-slate-800 font-medium whitespace-nowrap" style={{ fontSize: '13px' }}>{formatRp(d.amount)}</td>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '13px' }}>{formatDate(d.date_requested)}</td>
                        {/* Payment method column */}
                        <td className="px-4 py-3">
                          <PaymentInfo record={enriched} />
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full" style={{ fontSize: '12px' }}>{d.category}</span>
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            {/* Expand/view details */}
                            <button onClick={() => setExpandedId(expandedId === d.id ? null : d.id)}
                              className="text-slate-400 hover:text-orange-500 transition-colors" style={{ fontSize: '12px' }}>
                              {expandedId === d.id ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            </button>

                            {/* Disburse button — accounting role only, only for pending */}
                            {canDisburse && d.status === 'pending' && (
                              <button onClick={() => setDisburseRecord(enriched)}
                                className="flex items-center gap-1 px-2.5 py-1 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors"
                                style={{ fontSize: '12px', fontWeight: 500 }}>
                                <Banknote className="w-3 h-3" /> Disburse
                              </button>
                            )}

                            {/* Edit — accounting role only */}
                            {canDisburse && (
                              <button onClick={() => setEditRecord(d)}
                                className="flex items-center gap-1 text-slate-400 hover:text-orange-500 transition-colors" style={{ fontSize: '12px' }}>
                                <Pencil className="w-3 h-3" /> Edit
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expanded detail row */}
                      {expandedId === d.id && (
                        <tr key={`${d.id}-exp`} className="bg-slate-50/60">
                          <td colSpan={11} className="px-6 py-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <p className="text-slate-400 uppercase mb-2" style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.06em' }}>Disbursement Details</p>
                                <div className="space-y-1.5" style={{ fontSize: '13px' }}>
                                  <p><span className="text-slate-400">Purpose:</span> <span className="text-slate-700">{d.purpose}</span></p>
                                  <p><span className="text-slate-400">Amount:</span> <span className="text-slate-800 font-semibold">{formatRp(d.amount)}</span></p>
                                  <p><span className="text-slate-400">Account:</span> <span className="text-slate-700">{d.account || '—'}</span></p>
                                  {d.date_disbursed && <p><span className="text-slate-400">Disbursed:</span> <span className="text-slate-700">{formatDate(d.date_disbursed)}</span></p>}
                                </div>
                              </div>
                              <div>
                                <p className="text-slate-400 uppercase mb-2" style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.06em' }}>Payment Info</p>
                                <PaymentInfo record={enriched} />
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Disburse Modal */}
      {disburseRecord && (
        <DisburseModal
          record={disburseRecord}
          onClose={() => setDisburseRecord(null)}
          onSave={handleSaved}
        />
      )}

      {/* Edit Modal — accounting role only */}
      {editRecord && canDisburse && (
        <EditRequestModal
          tableName="disbursements"
          record={editRecord}
          fields={DISBURSEMENT_FIELDS}
          onClose={() => setEditRecord(null)}
          onDirectUpdate={async (data) => {
            const updated = await updateDisbursement(editRecord.id, data);
            handleSaved(updated);
            setEditRecord(null);
          }}
        />
      )}
    </div>
  );
}
