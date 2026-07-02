import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  Search, Plus, X, Truck, Clock, CheckCircle2, Package,
  AlertCircle, Pencil, Send, ArrowLeftRight, Link, Bus, ArrowLeft,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { StatusLogBadge } from '../components/StatusLogBadge';
import { EditRequestModal } from '../components/EditRequestModal';
import { fetchOutgoingShipments, fetchShipment, createShipment, updateShipment, fetchAllBranches } from '../services/apiService';
import { formatDate } from '../services/dateUtils';

const emptyForm = {
  ref: '', client: '', items: '', qty: '', destination: '', carrier: '',
  weight: '', scheduled_date: '', tracking: '', driver: '', vehicle: '',
};

const SHIPMENT_FIELDS = [
  { key: 'ref', label: 'Ref #' },
  { key: 'client', label: 'Client' },
  { key: 'items', label: 'Items', wide: true },
  { key: 'qty', label: 'Qty', type: 'number' },
  { key: 'destination', label: 'Destination', wide: true },
  { key: 'carrier', label: 'Carrier' },
  { key: 'driver', label: 'Driver' },
  { key: 'vehicle', label: 'Vehicle' },
  { key: 'scheduled_date', label: 'Scheduled Date', type: 'date' },
  { key: 'delivered_date', label: 'Delivered Date', type: 'date' },
  { key: 'status', label: 'Status', type: 'select', options: ['processing','on shipping','shipped','in transit','delivered','finished','cancelled'].map(v => ({ value: v, label: v })) },
  { key: 'tracking', label: 'Tracking', wide: true },
];

const inp = 'w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50 text-slate-800';

// ── Ship Modal ────────────────────────────────────────────────────────────────
function ShipModal({ shipment, onClose, onShipped }) {
  const [method, setMethod]     = useState(''); // 'lalamove' | 'bus'
  const [form, setForm]         = useState({
    lalamove_link:    '',
    bus_company:      '',
    shipping_number:  '',
    bus_number:       '',
    conductor_phone:  '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]           = useState('');

  const handle = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const submit = async () => {
    setError('');
    if (!method) return setError('Please select a shipping method.');
    if (method === 'lalamove' && !form.lalamove_link.trim())
      return setError('Lalamove order link is required.');
    if (method === 'bus') {
      if (!form.bus_company.trim())     return setError('Bus company name is required.');
      if (!form.shipping_number.trim()) return setError('Shipping number is required.');
      if (!form.bus_number.trim())      return setError('Bus number is required.');
      if (!form.conductor_phone.trim()) return setError('Conductor phone number is required.');
    }
    setSubmitting(true);
    try {
      const payload = {
        ...shipment,
        status:           'on shipping',
        ship_type:        method,
        lalamove_link:    method === 'lalamove' ? form.lalamove_link.trim() : null,
        bus_company:      method === 'bus' ? form.bus_company.trim()      : null,
        shipping_number:  method === 'bus' ? form.shipping_number.trim()  : null,
        bus_number:       method === 'bus' ? form.bus_number.trim()       : null,
        conductor_phone:  method === 'bus' ? form.conductor_phone.trim()  : null,
      };
      const updated = await updateShipment(shipment.id, payload);
      onShipped(updated);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to update shipment.');
    } finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-100">
          <div>
            <h3 className="text-slate-800 font-semibold" style={{ fontSize: '16px' }}>Ship Order</h3>
            <p className="text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>
              {shipment.ref} → {shipment.destination}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <p className="text-red-700" style={{ fontSize: '13px' }}>{error}</p>
            </div>
          )}

          {/* Shipment summary */}
          <div className="bg-slate-50 rounded-xl p-4 space-y-1.5">
            <p className="text-slate-500" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Shipment Info</p>
            <p className="text-slate-700" style={{ fontSize: '13px' }}><span className="text-slate-400">Items:</span> {shipment.items}</p>
            <p className="text-slate-700" style={{ fontSize: '13px' }}><span className="text-slate-400">Qty:</span> {shipment.qty || '—'}</p>
            <p className="text-slate-700" style={{ fontSize: '13px' }}><span className="text-slate-400">Destination:</span> {shipment.destination || '—'}</p>
          </div>

          {/* Method selector */}
          <div>
            <p className="text-slate-600 font-medium mb-3" style={{ fontSize: '13px' }}>Select Shipping Method</p>
            <div className="flex gap-3">
              {/* Lalamove */}
              <button
                onClick={() => setMethod('lalamove')}
                className={`flex-1 rounded-xl border-2 p-4 text-left transition-all ${
                  method === 'lalamove'
                    ? 'border-green-500 bg-green-500 shadow-sm'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${method === 'lalamove' ? 'bg-white/30' : 'bg-green-50'}`}>
                  <Link className={`w-5 h-5 ${method === 'lalamove' ? 'text-white' : 'text-green-600'}`} />
                </div>
                <p className={`font-semibold mb-0.5 ${method === 'lalamove' ? 'text-white' : 'text-slate-800'}`} style={{ fontSize: '14px' }}>Lalamove</p>
                <p className={`${method === 'lalamove' ? 'text-white/80' : 'text-slate-500'}`} style={{ fontSize: '12px' }}>Paste the Lalamove order link.</p>
              </button>

              {/* Bus Transport */}
              <button
                onClick={() => setMethod('bus')}
                className={`flex-1 rounded-xl border-2 p-4 text-left transition-all ${
                  method === 'bus'
                    ? 'border-blue-500 bg-blue-500 shadow-sm'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${method === 'bus' ? 'bg-white/30' : 'bg-blue-50'}`}>
                  <Bus className={`w-5 h-5 ${method === 'bus' ? 'text-white' : 'text-blue-600'}`} />
                </div>
                <p className={`font-semibold mb-0.5 ${method === 'bus' ? 'text-white' : 'text-slate-800'}`} style={{ fontSize: '14px' }}>Bus Transport</p>
                <p className={`${method === 'bus' ? 'text-white/80' : 'text-slate-500'}`} style={{ fontSize: '12px' }}>Fill in bus and conductor details.</p>
              </button>
            </div>
          </div>

          {/* ── Lalamove fields ── */}
          {method === 'lalamove' && (
            <div className="border-t border-slate-100 pt-4 space-y-4">
              <div>
                <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '13px' }}>
                  Lalamove Order Link <span className="text-red-400">*</span>
                </label>
                <p className="text-slate-400 mb-2" style={{ fontSize: '11px' }}>
                  The sender name will be auto-filled from the shipment. Paste the full Lalamove order URL.
                </p>
                <input
                  name="lalamove_link"
                  value={form.lalamove_link}
                  onChange={handle}
                  placeholder="https://app.lalamove.com/order/..."
                  className={inp}
                  style={{ fontSize: '13px' }}
                />
              </div>
              <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 space-y-2">
                <div>
                  <p className="text-green-700 font-medium" style={{ fontSize: '12px' }}>Sender Branch (auto-filled)</p>
                  <p className="text-green-800" style={{ fontSize: '13px' }}>{shipment.from_branch_name || shipment.ref}</p>
                </div>
                <div className="border-t border-green-200 pt-2">
                  <p className="text-green-700 font-medium" style={{ fontSize: '12px' }}>Initiated By</p>
                  <p className="text-green-800" style={{ fontSize: '13px' }}>
                    {shipment.creator_username
                      ? `${shipment.creator_username}${shipment.creator_email ? ` (${shipment.creator_email})` : ''}`
                      : '—'}
                  </p>
                </div>
                <div className="border-t border-green-200 pt-2">
                  <p className="text-green-700 font-medium" style={{ fontSize: '12px' }}>Destination Branch</p>
                  <p className="text-green-800" style={{ fontSize: '13px' }}>{shipment.to_branch_name || shipment.destination || '—'}</p>
                </div>
              </div>
            </div>
          )}

          {/* ── Bus Transport fields ── */}
          {method === 'bus' && (
            <div className="border-t border-slate-100 pt-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '13px' }}>
                    Bus Company <span className="text-red-400">*</span>
                  </label>
                  <input name="bus_company" value={form.bus_company} onChange={handle}
                    placeholder="e.g. Ceres Bus" className={inp} style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '13px' }}>
                    Shipping Number <span className="text-red-400">*</span>
                  </label>
                  <input name="shipping_number" value={form.shipping_number} onChange={handle}
                    placeholder="e.g. SHP-2026-001" className={inp} style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '13px' }}>
                    Bus Number <span className="text-red-400">*</span>
                  </label>
                  <input name="bus_number" value={form.bus_number} onChange={handle}
                    placeholder="e.g. Bus 42" className={inp} style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '13px' }}>
                    Conductor Phone <span className="text-red-400">*</span>
                  </label>
                  <input name="conductor_phone" value={form.conductor_phone} onChange={handle}
                    placeholder="e.g. 09XXXXXXXXX" className={inp} style={{ fontSize: '13px' }} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 px-6 pb-6">
          <button onClick={onClose}
            className="px-5 py-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
            style={{ fontSize: '13px' }}>
            Cancel
          </button>
          <button onClick={submit} disabled={submitting || !method}
            className="px-5 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white transition-colors flex items-center gap-2"
            style={{ fontSize: '13px', fontWeight: 500 }}>
            {submitting && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
            <Send className="w-3.5 h-3.5" /> Confirm Shipment
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function LogisticsOutgoing() {
  const navigate = useNavigate();
  const [shipments, setShipments]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showModal, setShowModal]   = useState(false);
  const [editRecord, setEditRecord] = useState(null);
  const [shipRecord, setShipRecord] = useState(null); // ship modal
  const [loadingShipId, setLoadingShipId] = useState(null); // id being fetched for ship modal
  const [form, setForm]             = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]           = useState('');
  const [allBranches, setAllBranches] = useState([]);
  const [destBranchId, setDestBranchId] = useState(''); // to_branch_id for new shipment

  const currentUser = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();
  const isAdmin = currentUser.role === 'admin';

  useEffect(() => {
    fetchOutgoingShipments().then(setShipments).catch(() => {}).finally(() => setLoading(false));
    fetchAllBranches().then(setAllBranches).catch(() => {});
  }, []);

  const handleField  = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const handleSubmit = async () => {
    setError('');
    if (!form.ref.trim())   return setError('Reference number is required.');
    if (!form.client.trim()) return setError('Client is required.');
    if (!form.items.trim()) return setError('Items description is required.');
    setSubmitting(true);
    try {
      const payload = { ...form, status: 'processing' };
      if (destBranchId) payload.to_branch_id = parseInt(destBranchId, 10);
      const created = await createShipment(payload);
      setShipments(p => [created, ...p]);
      setShowModal(false);
      setForm(emptyForm);
      setDestBranchId('');
    } catch (err) {
      setError(err.message || 'Failed to create shipment.');
    } finally { setSubmitting(false); }
  };

  const handleShipped = (updated) => {
    setShipments(p => p.map(s => s.id === updated.id ? updated : s));
  };

  const filtered = shipments.filter(s => {
    const q = search.toLowerCase();
    return (s.ref?.toLowerCase().includes(q) || s.client?.toLowerCase().includes(q) || s.items?.toLowerCase().includes(q))
      && (statusFilter === 'all' || s.status === statusFilter);
  });

  const terminalStatuses = ['delivered', 'finished', 'completed'];

  return (
    <div className="space-y-5">

      {/* Back button */}
      <button
        onClick={() => navigate('/logistics')}
        className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 transition-colors"
        style={{ fontSize: '14px' }}
      >
        <ArrowLeft className="w-4 h-4" /> Back to Logistics
      </button>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total',       value: shipments.length,                                       icon: Truck,        color: 'bg-indigo-100 text-indigo-600' },
          { label: 'Processing',  value: shipments.filter(s => s.status === 'processing').length,  icon: Package,      color: 'bg-slate-100 text-slate-600'   },
          { label: 'On Shipping', value: shipments.filter(s => s.status === 'on shipping').length, icon: ArrowLeftRight, color: 'bg-amber-100 text-amber-600'  },
          { label: 'Delivered',   value: shipments.filter(s => s.status === 'delivered').length,  icon: CheckCircle2, color: 'bg-green-100 text-green-600'   },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${s.color}`}><s.icon className="w-5 h-5" /></div>
            <div>
              <p className="text-slate-800 font-semibold" style={{ fontSize: '22px' }}>{s.value}</p>
              <p className="text-slate-400" style={{ fontSize: '12px' }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" placeholder="Search ref, client, items…" value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 text-slate-700"
            style={{ fontSize: '13px' }} />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400"
          style={{ fontSize: '13px' }}>
          <option value="all">All Status</option>
          {['processing','on shipping','shipped','in transit','delivered','finished'].map(v => (
            <option key={v} value={v}>{v.charAt(0).toUpperCase() + v.slice(1)}</option>
          ))}
        </select>
        <button onClick={() => { setShowModal(true); setError(''); setForm(emptyForm); }}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors ml-auto"
          style={{ fontSize: '13px', fontWeight: 500 }}>
          <Plus className="w-4 h-4" /> New Shipment
        </button>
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
                  {['Ref #','Client','Items','Qty','Destination','Carrier / Method','Scheduled','Status','Tracking','Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-slate-500 whitespace-nowrap"
                      style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={10} className="px-4 py-12 text-center text-slate-300" style={{ fontSize: '14px' }}>No shipments found.</td></tr>
                ) : filtered.map(s => (
                  <tr key={s.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3 text-orange-500 font-medium" style={{ fontSize: '13px' }}>{s.ref}</td>
                    <td className="px-4 py-3 text-slate-700" style={{ fontSize: '13px' }}>{s.client}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate" style={{ fontSize: '13px' }}>{s.items}</td>
                    <td className="px-4 py-3 text-slate-500" style={{ fontSize: '13px' }}>{s.qty || '—'}</td>
                    <td className="px-4 py-3 text-slate-500 max-w-xs truncate" style={{ fontSize: '13px' }}>{s.destination || '—'}</td>
                    <td className="px-4 py-3" style={{ fontSize: '13px' }}>
                      {s.ship_type === 'lalamove' ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded-full" style={{ fontSize: '11px', fontWeight: 500 }}>
                            <Link className="w-3 h-3" /> Lalamove
                          </span>
                          {s.lalamove_link && (
                            <a href={s.lalamove_link} target="_blank" rel="noreferrer"
                              className="block text-blue-400 hover:underline mt-0.5 truncate max-w-32" style={{ fontSize: '11px' }}>
                              View Order
                            </a>
                          )}
                        </div>
                      ) : s.ship_type === 'bus' ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full" style={{ fontSize: '11px', fontWeight: 500 }}>
                            <Bus className="w-3 h-3" /> {s.bus_company || 'Bus'}
                          </span>
                          {s.bus_number && <p className="text-slate-400 mt-0.5" style={{ fontSize: '11px' }}>Bus {s.bus_number} · #{s.shipping_number}</p>}
                          {s.conductor_phone && <p className="text-slate-400" style={{ fontSize: '11px' }}>📞 {s.conductor_phone}</p>}
                        </div>
                      ) : (
                        <span className="text-slate-400" style={{ fontSize: '13px' }}>{s.carrier || '—'}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '13px' }}>{formatDate(s.scheduled_date)}</td>
                    <td className="px-4 py-3">
                      <div>
                        <StatusBadge status={s.status} />
                        {terminalStatuses.includes(s.status?.toLowerCase()) && (
                          <StatusLogBadge tableName="shipments" record={s} />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-400" style={{ fontSize: '12px' }}>{s.tracking || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {/* Ship button — admin always; staff only if they created the shipment.
                            Checking created_by_user_id (not branch_id) correctly covers deployment
                            shipments whose branch_id comes from the deployment form's from_branch
                            field, which may differ from the user's active_branch_id in localStorage. */}
                        {s.status === 'processing' && (isAdmin || String(s.created_by_user_id) === String(currentUser.id)) && (
                          <button
                            onClick={async () => {
                              setLoadingShipId(s.id);
                              try {
                                const detail = await fetchShipment(s.id);
                                setShipRecord(detail);
                              } catch {
                                setShipRecord(s);
                              } finally {
                                setLoadingShipId(null);
                              }
                            }}
                            disabled={loadingShipId === s.id}
                            className="flex items-center gap-1 px-2.5 py-1 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white rounded-lg transition-colors"
                            style={{ fontSize: '12px', fontWeight: 500 }}
                          >
                            {loadingShipId === s.id
                              ? <span className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                              : <Send className="w-3 h-3" />}
                            Ship
                          </button>
                        )}
                        {s.status !== 'delivered' && (
                          <button onClick={() => setEditRecord(s)}
                            className="flex items-center gap-1 text-slate-400 hover:text-orange-500 transition-colors"
                            style={{ fontSize: '12px' }}>
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Shipment Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-slate-800 font-semibold">New Outgoing Shipment</h3>
              <button onClick={() => { setShowModal(false); setDestBranchId(''); }} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              {error && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-red-700" style={{ fontSize: '13px' }}>{error}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                {[['ref','Ref # *','LO-2026-0001'],['client','Client *','Client name'],
                  ['items','Items *','Cargo description'],['destination','Destination','City / Address'],
                  ['carrier','Carrier','Shipping company'],['tracking','Tracking #',''],
                  ['driver','Driver','Driver name'],['vehicle','Vehicle','Plate number']].map(([name, label, ph]) => (
                  <div key={name} className={name === 'items' || name === 'destination' ? 'col-span-2' : ''}>
                    <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>{label}</label>
                    <input name={name} value={form[name]} onChange={handleField} placeholder={ph}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                      style={{ fontSize: '13px' }} />
                  </div>
                ))}
                {/* Destination branch selector — links shipment to a branch so it appears in their Incoming */}
                <div className="col-span-2">
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Destination Branch <span className="text-slate-400">(optional — for branch-to-branch transfers)</span></label>
                  <select value={destBranchId} onChange={e => {
                    setDestBranchId(e.target.value);
                    if (e.target.value) {
                      const b = allBranches.find(b => String(b.id) === e.target.value);
                      if (b) setForm(p => ({ ...p, destination: b.branch_name }));
                    }
                  }}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }}>
                    <option value="">— Not a branch transfer —</option>
                    {allBranches.map(b => <option key={b.id} value={b.id}>{b.branch_name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Qty</label>
                  <input name="qty" value={form.qty} onChange={handleField} type="number"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Scheduled Date</label>
                  <input name="scheduled_date" value={form.scheduled_date} onChange={handleField} type="date"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }} />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 pb-6">
              <button onClick={() => { setShowModal(false); setDestBranchId(''); }}
                className="px-5 py-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                style={{ fontSize: '13px' }}>Cancel</button>
              <button onClick={handleSubmit} disabled={submitting}
                className="px-5 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white flex items-center gap-2"
                style={{ fontSize: '13px' }}>
                {submitting && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                Create Shipment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ship Modal */}
      {shipRecord && (
        <ShipModal
          shipment={shipRecord}
          onClose={() => setShipRecord(null)}
          onShipped={handleShipped}
        />
      )}

      {/* Edit Modal */}
      {editRecord && (
        <EditRequestModal
          tableName="shipments"
          record={editRecord}
          fields={SHIPMENT_FIELDS}
          onClose={() => setEditRecord(null)}
          onDirectUpdate={async (data) => {
            const updated = await updateShipment(editRecord.id, data);
            setShipments(p => p.map(r => r.id === editRecord.id ? { ...r, ...updated } : r));
            setEditRecord(null);
          }}
        />
      )}
    </div>
  );
}
