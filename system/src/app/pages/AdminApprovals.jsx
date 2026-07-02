import { useState, useEffect } from 'react';
import { CheckCircle2, XCircle, Clock, ChevronDown, ChevronRight, User } from 'lucide-react';
import { fetchEditRequests, reviewEditRequest } from '../services/apiService';
import { formatDateTime } from '../services/dateUtils';

function DiffView({ original, proposed }) {
  const allKeys = Array.from(new Set([...Object.keys(original || {}), ...Object.keys(proposed || {})]));
  const changed = allKeys.filter(k => String(original?.[k] ?? '') !== String(proposed?.[k] ?? ''));
  if (changed.length === 0) return <p className="text-slate-400 text-xs">No field changes detected.</p>;
  return (
    <div className="space-y-1.5">
      {changed.map(k => (
        <div key={k} className="grid grid-cols-3 gap-2 items-start">
          <span className="text-slate-500 font-medium" style={{ fontSize: '11px', textTransform: 'uppercase' }}>{k.replace(/_/g, ' ')}</span>
          <div className="bg-red-50 border border-red-200 rounded px-2 py-1">
            <p className="text-red-700 line-through" style={{ fontSize: '11px' }}>{String(original?.[k] ?? '—')}</p>
          </div>
          <div className="bg-green-50 border border-green-200 rounded px-2 py-1">
            <p className="text-green-700" style={{ fontSize: '11px' }}>{String(proposed?.[k] ?? '—')}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function RequestCard({ req, onReview }) {
  const [expanded, setExpanded] = useState(false);
  const isPending = req.status === 'pending';

  return (
    <div className={`border rounded-xl overflow-hidden ${isPending ? 'border-amber-200' : req.status === 'approved' ? 'border-green-200' : 'border-slate-200'}`}>
      <div className={`px-4 py-3 flex items-center gap-3 cursor-pointer ${isPending ? 'bg-amber-50' : 'bg-slate-50'}`}
        onClick={() => setExpanded(e => !e)}>
        <div className="flex-1 flex items-center gap-3">
          <div className="w-8 h-8 bg-white border border-slate-200 rounded-full flex items-center justify-center flex-shrink-0">
            <User className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <p className="text-slate-800 font-medium" style={{ fontSize: '13px' }}>
              {req.requester_name}
              <span className="text-slate-400 font-normal"> requested to edit </span>
              <span className="text-orange-600">{req.table_name}</span>
              <span className="text-slate-500"> #{req.record_id}</span>
            </p>
            <p className="text-slate-400" style={{ fontSize: '11px' }}>
              {formatDateTime(req.created_at)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {req.status === 'pending' && (
            <>
              <button
                onClick={e => { e.stopPropagation(); onReview(req.id, 'approve'); }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
                style={{ fontSize: '12px', fontWeight: 500 }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Approve
              </button>
              <button
                onClick={e => { e.stopPropagation(); onReview(req.id, 'reject'); }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                style={{ fontSize: '12px', fontWeight: 500 }}
              >
                <XCircle className="w-3.5 h-3.5" /> Reject
              </button>
            </>
          )}
          {req.status !== 'pending' && (
            <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${req.status === 'approved' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
              {req.status}
            </span>
          )}
          {expanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        </div>
      </div>

      {expanded && (
        <div className="px-4 py-4 bg-white border-t border-slate-100">
          <div className="grid grid-cols-3 gap-2 mb-3">
            <p className="text-slate-400 font-semibold uppercase" style={{ fontSize: '10px', letterSpacing: '0.06em' }}>Field</p>
            <p className="text-red-500 font-semibold uppercase" style={{ fontSize: '10px', letterSpacing: '0.06em' }}>Original</p>
            <p className="text-green-600 font-semibold uppercase" style={{ fontSize: '10px', letterSpacing: '0.06em' }}>Proposed</p>
          </div>
          <DiffView original={req.original_data} proposed={req.proposed_data} />
        </div>
      )}
    </div>
  );
}

export function AdminApprovals() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('pending');
  const [processing, setProcessing] = useState(null);

  useEffect(() => {
    fetchEditRequests()
      .then(setRequests)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleReview = async (id, action) => {
    setProcessing(id);
    try {
      await reviewEditRequest(id, action);
      setRequests(prev => prev.map(r =>
        r.id === id ? { ...r, status: action === 'approve' ? 'approved' : 'rejected' } : r
      ));
    } catch (err) {
      alert(err.message || 'Failed to process request.');
    } finally {
      setProcessing(null);
    }
  };

  const pending  = requests.filter(r => r.status === 'pending');
  const reviewed = requests.filter(r => r.status !== 'pending');
  const shown    = tab === 'pending' ? pending : reviewed;

  return (
    <div className="space-y-5">

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Pending', value: pending.length, color: 'bg-amber-100 text-amber-600', dot: 'bg-amber-400' },
          { label: 'Approved', value: requests.filter(r => r.status === 'approved').length, color: 'bg-green-100 text-green-600', dot: 'bg-green-400' },
          { label: 'Rejected', value: requests.filter(r => r.status === 'rejected').length, color: 'bg-slate-100 text-slate-500', dot: 'bg-slate-400' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${s.color}`}>
              <span className="font-bold" style={{ fontSize: '18px' }}>{s.value}</span>
            </div>
            <p className="text-slate-600 font-medium" style={{ fontSize: '14px' }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs + list */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex border-b border-slate-100">
          {[['pending', `Pending (${pending.length})`], ['reviewed', `History (${reviewed.length})`]].map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)}
              className={`px-5 py-3.5 text-sm font-medium transition-colors border-b-2 ${tab === key ? 'border-orange-500 text-orange-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="p-4">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <span className="w-6 h-6 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
            </div>
          ) : shown.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Clock className="w-10 h-10 text-slate-200 mb-3" />
              <p className="text-slate-400" style={{ fontSize: '14px' }}>
                {tab === 'pending' ? 'No pending edit requests.' : 'No reviewed requests yet.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {shown.map(req => (
                <RequestCard key={req.id} req={req} onReview={handleReview} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
