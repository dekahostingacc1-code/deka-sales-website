import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { Search, Plus, X, Package, Warehouse, ShoppingCart, AlertTriangle, AlertCircle, Pencil, ArrowLeft } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { StatusLogBadge } from '../components/StatusLogBadge';
import { EditRequestModal } from '../components/EditRequestModal';
import { fetchOrders, createOrder, updateOrder, fetchDeliveries, createDelivery, updateDelivery, fetchIncomingShipments, updateShipment, fetchMyBranches } from '../services/apiService';
import { formatDate } from '../services/dateUtils';

const platforms = ['Alibaba', 'Shopee', 'Lazada', 'Amazon', 'Direct Order'];
const emptyForm = { ref: '', platform: '', vendor: '', items: '', qty: '', unit: '', total_cost: '', order_date: '', est_delivery: '', tracking: '' };
const emptyDeliveryForm = { ref: '', vendor: '', items: '', qty: '', eta: '', courier: '' };

const ORDER_FIELDS = [
  { key: 'ref', label: 'Ref #' },
  { key: 'platform', label: 'Platform' },
  { key: 'vendor', label: 'Vendor' },
  { key: 'items', label: 'Items', wide: true },
  { key: 'qty', label: 'Qty', type: 'number' },
  { key: 'unit', label: 'Unit' },
  { key: 'total_cost', label: 'Total Cost', type: 'number' },
  { key: 'order_date', label: 'Order Date', type: 'date' },
  { key: 'est_delivery', label: 'Est. Delivery', type: 'date' },
  { key: 'status', label: 'Status', type: 'select', options: ['processing','shipped','delivered','cancelled'].map(v => ({ value: v, label: v })) },
  { key: 'tracking', label: 'Tracking', wide: true },
];

const DELIVERY_FIELDS = [
  { key: 'ref', label: 'Ref #' },
  { key: 'vendor', label: 'Vendor' },
  { key: 'items', label: 'Items', wide: true },
  { key: 'qty', label: 'Qty', type: 'number' },
  { key: 'eta', label: 'ETA', type: 'date' },
  { key: 'courier', label: 'Courier' },
  { key: 'status', label: 'Status', type: 'select', options: ['pending','in transit','delivered','processed','finished'].map(v => ({ value: v, label: v })) },
];

export function LogisticsIncoming() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [transferShipments, setTransferShipments] = useState([]);
  const [receivingId, setReceivingId] = useState(null);
  const [receiving, setReceiving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('orders');
  const activeBranchId = localStorage.getItem('active_branch_id');
  const currentUser = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();
  const isAdmin = currentUser.role === 'admin';

  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editRecord, setEditRecord] = useState(null);
  const [editTable, setEditTable] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [deliveryForm, setDeliveryForm] = useState(emptyDeliveryForm);
  const [deliverySubmitting, setDeliverySubmitting] = useState(false);
  const [deliveryError, setDeliveryError] = useState('');
  // Non-admin's fixed DB-assigned branch, fetched once — not sourced from
  // localStorage, since the branch switcher doesn't actually gate by role
  // and could show a branch the user merely browsed to, not their real one.
  const [myBranch, setMyBranch] = useState(null);
  // Branch snapshot for the currently open modal — captured once when the
  // modal opens (see the "New Order" button below) and never re-read from
  // localStorage/myBranch afterward, so display and submitted value can't diverge.
  const [modalBranch, setModalBranch] = useState(null);

  useEffect(() => {
    Promise.allSettled([fetchOrders(), fetchDeliveries(), fetchIncomingShipments()]).then(([o, d, sh]) => {
      if (o.status === 'fulfilled') setOrders(o.value);
      if (d.status === 'fulfilled') setDeliveries(d.value);
      // Backend already scopes to: to_branch_id = activeBranch AND status = 'on shipping'
      if (sh.status === 'fulfilled') setTransferShipments(sh.value);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      fetchMyBranches().then(rows => {
        if (rows[0]) setMyBranch({ id: rows[0].id, name: rows[0].branch_name });
      }).catch(() => {});
    }
  }, [isAdmin]);

  const handleField = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const handleSubmit = async () => {
    setError('');
    if (!form.ref.trim()) return setError('Reference number is required.');
    if (!form.items.trim()) return setError('Items description is required.');
    if (!form.qty || isNaN(Number(form.qty))) return setError('Valid quantity is required.');
    if (!form.total_cost || isNaN(Number(form.total_cost))) return setError('Valid total cost is required.');
    if (!form.order_date) return setError('Order date is required.');
    if (!modalBranch?.id) return setError('No branch selected. Close and reopen this form.');
    setSubmitting(true);
    try {
      const created = await createOrder({ ...form, qty: Number(form.qty), total_cost: Number(form.total_cost), branch_id: modalBranch.id });
      // Match the server's ORDER BY order_date DESC, id DESC so the new row
      // lands in the same position here as it will after a refetch.
      setOrders(p => [created, ...p].sort((a, b) => {
        const dateDiff = new Date(b.order_date) - new Date(a.order_date);
        return dateDiff !== 0 ? dateDiff : b.id - a.id;
      }));
      setShowModal(false);
      setForm(emptyForm);
    } catch (err) {
      setError(err.message || 'Failed to create order.');
    } finally { setSubmitting(false); }
  };

  const handleDeliveryField = (e) => setDeliveryForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const handleDeliverySubmit = async () => {
    setDeliveryError('');
    if (!deliveryForm.ref.trim()) return setDeliveryError('Reference number is required.');
    if (!deliveryForm.items.trim()) return setDeliveryError('Items description is required.');
    if (!modalBranch?.id) return setDeliveryError('No branch selected. Close and reopen this form.');
    setDeliverySubmitting(true);
    try {
      const created = await createDelivery({ ...deliveryForm, branch_id: modalBranch.id });
      // No sort needed here (unlike orders): GET /deliveries orders by id DESC,
      // not a user-settable date, and a new row always has the highest id —
      // prepending always matches the server's order.
      setDeliveries(p => [created, ...p]);
      setShowDeliveryModal(false);
      setDeliveryForm(emptyDeliveryForm);
    } catch (err) {
      setDeliveryError(err.message || 'Failed to create delivery.');
    } finally { setDeliverySubmitting(false); }
  };


  const handleReceive = async (shipment) => {
    setReceivingId(shipment.id);
    setReceiving(true);
    try {
      const updated = await updateShipment(shipment.id, {
        ...shipment,
        status: 'delivered',
        received_by_user_id: currentUser.id,
      });
      setTransferShipments(p => p.map(s => s.id === shipment.id ? updated : s));
    } catch {
      alert('Failed to mark as received. Please try again.');
    } finally {
      setReceivingId(null);
      setReceiving(false);
    }
  };

  const openEdit = (record, table) => { setEditRecord(record); setEditTable(table); };

  const filteredOrders = orders.filter(o => {
    const q = search.toLowerCase();
    return o.ref?.toLowerCase().includes(q) || o.vendor?.toLowerCase().includes(q) || o.items?.toLowerCase().includes(q);
  });
  const filteredDeliveries = deliveries.filter(d => {
    const q = search.toLowerCase();
    return d.ref?.toLowerCase().includes(q) || d.vendor?.toLowerCase().includes(q) || d.items?.toLowerCase().includes(q);
  });

  const terminalStatuses = ['delivered', 'processed', 'finished', 'completed'];
  const stats = [
    { label: 'Total Orders', value: orders.length, icon: ShoppingCart, color: 'bg-blue-100 text-blue-600' },
    { label: 'Processing', value: orders.filter(o => o.status === 'processing').length, icon: Package, color: 'bg-amber-100 text-amber-600' },
    { label: 'Delivered', value: orders.filter(o => o.status === 'delivered').length, icon: Warehouse, color: 'bg-green-100 text-green-600' },
    { label: 'Alerts', value: orders.filter(o => o.status === 'cancelled').length, icon: AlertTriangle, color: 'bg-red-100 text-red-600' },
  ];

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
        {stats.map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${s.color}`}><s.icon className="w-5 h-5" /></div>
            <div>
              <p className="text-slate-800 font-semibold" style={{ fontSize: '22px' }}>{s.value}</p>
              <p className="text-slate-400" style={{ fontSize: '12px' }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table card */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
          <div className="flex gap-1">
            {[
                { key: 'orders', label: 'Orders' },
                { key: 'deliveries', label: 'Deliveries' },
                { key: 'transfers', label: `Transfer Incoming${transferShipments.length > 0 ? ` (${transferShipments.length})` : ''}` },
              ].map(({ key, label }) => (
              <button key={key} onClick={() => setActiveTab(key)}
                className={`px-4 py-1.5 rounded-lg transition-colors ${activeTab === key ? 'bg-orange-500 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
                style={{ fontSize: '13px', fontWeight: 500 }}>{label}</button>
            ))}
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input type="text" placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 text-slate-700"
                style={{ fontSize: '13px', width: '200px' }} />
            </div>
            {activeTab === 'orders' && (
              <button onClick={() => {
                  setShowModal(true);
                  setError('');
                  setForm(emptyForm);
                  setModalBranch(
                    isAdmin
                      ? { id: localStorage.getItem('active_branch_id'), name: localStorage.getItem('active_branch_name') || 'Unknown branch' }
                      : myBranch
                  );
                }}
                className="flex items-center gap-2 px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors"
                style={{ fontSize: '13px', fontWeight: 500 }}>
                <Plus className="w-3.5 h-3.5" /> New Order
              </button>
            )}
            {activeTab === 'deliveries' && (
              <button onClick={() => {
                  setShowDeliveryModal(true);
                  setDeliveryError('');
                  setDeliveryForm(emptyDeliveryForm);
                  setModalBranch(
                    isAdmin
                      ? { id: localStorage.getItem('active_branch_id'), name: localStorage.getItem('active_branch_name') || 'Unknown branch' }
                      : myBranch
                  );
                }}
                className="flex items-center gap-2 px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors"
                style={{ fontSize: '13px', fontWeight: 500 }}>
                <Plus className="w-3.5 h-3.5" /> New Delivery
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <span className="w-6 h-6 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
          </div>

          ) : activeTab === 'transfers' ? (
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  {['Ref #','Items','Qty','From','Destination','Carrier / Method','Received By','Status','Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-slate-500 whitespace-nowrap"
                      style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {transferShipments.length === 0 ? (
                  <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-300" style={{ fontSize: '14px' }}>
                    No incoming transfers for this branch.
                  </td></tr>
                ) : transferShipments.map(s => (
                  <tr key={s.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3 text-orange-500 font-medium" style={{ fontSize: '13px' }}>{s.ref}</td>
                    <td className="px-4 py-3 text-slate-700 max-w-xs truncate" style={{ fontSize: '13px' }}>{s.items}</td>
                    <td className="px-4 py-3 text-slate-500" style={{ fontSize: '13px' }}>{s.qty || '—'}</td>
                    <td className="px-4 py-3 text-slate-500" style={{ fontSize: '12px' }}>{s.from_branch_name || s.client || '—'}</td>
                    <td className="px-4 py-3 text-slate-500" style={{ fontSize: '13px' }}>{s.to_branch_name || s.destination || '—'}</td>
                    <td className="px-4 py-3" style={{ fontSize: '12px' }}>
                      {s.ship_type === 'lalamove' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded-full" style={{ fontSize: '11px', fontWeight: 500 }}>Lalamove</span>
                      ) : s.ship_type === 'bus' ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full" style={{ fontSize: '11px', fontWeight: 500 }}>{s.bus_company || 'Bus'}</span>
                          {s.bus_number && <p className="text-slate-400 mt-0.5" style={{ fontSize: '11px' }}>Bus {s.bus_number} · #{s.shipping_number}</p>}
                          {s.conductor_phone && <p className="text-slate-400" style={{ fontSize: '11px' }}>📞 {s.conductor_phone}</p>}
                        </div>
                      ) : <span className="text-slate-400">{s.carrier || '—'}</span>}
                    </td>
                    <td className="px-4 py-3" style={{ fontSize: '12px' }}>
                      {s.received_by_username
                        ? <div>
                            <p className="text-slate-700 font-medium">{s.received_by_username}</p>
                            <p className="text-slate-400">{s.received_by_email}</p>
                          </div>
                        : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                    <td className="px-4 py-3">
                      {/* Show Receive for: admin, branch-matched transfers, or project-deployment shipments
                          (project shipments have project_id set; backend already scoped them to
                           assigned employees only, so any non-admin who sees this row may receive it) */}
                      {(isAdmin || String(s.to_branch_id) === String(activeBranchId) || s.project_id != null) && s.status !== 'delivered' && (
                        <button
                          onClick={() => handleReceive(s)}
                          disabled={receivingId === s.id}
                          className="flex items-center gap-1 px-2.5 py-1 bg-green-500 hover:bg-green-600 disabled:bg-green-300 text-white rounded-lg transition-colors"
                          style={{ fontSize: '12px', fontWeight: 500 }}
                        >
                          {receivingId === s.id
                            ? <span className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                            : null}
                          Receive
                        </button>
                      )}
                      {s.status === 'delivered' && (
                        <span className="text-green-600 font-medium" style={{ fontSize: '12px' }}>✓ Received</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

        ) : activeTab === 'orders' ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  {['Ref #','Platform','Vendor','Items','Qty','Total Cost','Order Date','Est. Delivery','Status','Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-slate-500 whitespace-nowrap"
                      style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr><td colSpan={10} className="px-4 py-12 text-center text-slate-300" style={{ fontSize: '14px' }}>No orders found.</td></tr>
                ) : filteredOrders.map(o => (
                  <tr key={o.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3 text-orange-500 font-medium" style={{ fontSize: '13px' }}>{o.ref}</td>
                    <td className="px-4 py-3 text-slate-500" style={{ fontSize: '13px' }}>{o.platform || '—'}</td>
                    <td className="px-4 py-3 text-slate-700" style={{ fontSize: '13px' }}>{o.vendor || '—'}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate" style={{ fontSize: '13px' }}>{o.items}</td>
                    <td className="px-4 py-3 text-slate-600" style={{ fontSize: '13px' }}>{o.qty} {o.unit || ''}</td>
                    <td className="px-4 py-3 text-slate-800 font-medium whitespace-nowrap" style={{ fontSize: '13px' }}>Php {Number(o.total_cost).toLocaleString('id-ID')}</td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '13px' }}>{formatDate(o.order_date)}</td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '13px' }}>{formatDate(o.est_delivery)}</td>
                    <td className="px-4 py-3">
                      <div>
                        <StatusBadge status={o.status} />
                        {terminalStatuses.includes(o.status?.toLowerCase()) && (
                          <StatusLogBadge tableName="orders" record={o} />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => openEdit(o, 'orders')}
                        className="flex items-center gap-1 text-slate-400 hover:text-orange-500 transition-colors" style={{ fontSize: '12px' }}>
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  {['Ref #','Vendor','Items','Qty','ETA','Courier','Status','Last Updated','Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-slate-500 whitespace-nowrap"
                      style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredDeliveries.length === 0 ? (
                  <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-300" style={{ fontSize: '14px' }}>No deliveries found.</td></tr>
                ) : filteredDeliveries.map(d => (
                  <tr key={d.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3 text-orange-500 font-medium" style={{ fontSize: '13px' }}>{d.ref}</td>
                    <td className="px-4 py-3 text-slate-700" style={{ fontSize: '13px' }}>{d.vendor || '—'}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate" style={{ fontSize: '13px' }}>{d.items}</td>
                    <td className="px-4 py-3 text-slate-500" style={{ fontSize: '13px' }}>{d.qty || '—'}</td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '13px' }}>{formatDate(d.eta)}</td>
                    <td className="px-4 py-3 text-slate-500" style={{ fontSize: '13px' }}>{d.courier || '—'}</td>
                    <td className="px-4 py-3">
                      <div>
                        <StatusBadge status={d.status} />
                        {terminalStatuses.includes(d.status?.toLowerCase()) && (
                          <StatusLogBadge tableName="deliveries" record={d} />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '13px' }}>
                      {/* Sliced to just the date portion before formatDate() so it takes the
                          date-only branch, not the timestamp+time branch — updated_at has real
                          time-of-day data, unlike eta, so formatDate would otherwise show it. */}
                      {d.updated_by_username && d.updated_at ? `${d.updated_by_username} — ${formatDate(String(d.updated_at).slice(0, 10))}` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => openEdit(d, 'deliveries')}
                        className="flex items-center gap-1 text-slate-400 hover:text-orange-500 transition-colors" style={{ fontSize: '12px' }}>
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Order Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-slate-800 font-semibold">New Incoming Order</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              {error && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-red-700" style={{ fontSize: '13px' }}>{error}</p>
                </div>
              )}
              <div>
                <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Branch</label>
                <div className="w-full px-3 py-2.5 border border-slate-200 rounded-lg bg-slate-100 text-slate-700" style={{ fontSize: '13px' }}>
                  {modalBranch?.name || '—'}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Ref # *</label>
                  <input name="ref" value={form.ref} onChange={handleField} placeholder="LI-2026-0001"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Platform</label>
                  <select name="platform" value={form.platform} onChange={handleField}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }}>
                    <option value="">Select…</option>
                    {platforms.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Vendor</label>
                <input name="vendor" value={form.vendor} onChange={handleField} placeholder="Vendor name"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
              </div>
              <div>
                <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Items Description *</label>
                <input name="items" value={form.items} onChange={handleField} placeholder="Bearing Set 6205 ZZ (50 pcs)"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Qty *</label>
                  <input name="qty" value={form.qty} onChange={handleField} type="number"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Unit</label>
                  <input name="unit" value={form.unit} onChange={handleField} placeholder="pcs"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Total Cost *</label>
                  <input name="total_cost" value={form.total_cost} onChange={handleField} type="number"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Order Date *</label>
                  <input name="order_date" value={form.order_date} onChange={handleField} type="date"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Est. Delivery</label>
                  <input name="est_delivery" value={form.est_delivery} onChange={handleField} type="date"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Tracking Number</label>
                <input name="tracking" value={form.tracking} onChange={handleField} placeholder="JNE-9821049182"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 pb-6">
              <button onClick={() => setShowModal(false)}
                className="px-5 py-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50" style={{ fontSize: '13px' }}>Cancel</button>
              <button onClick={handleSubmit} disabled={submitting}
                className="px-5 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white flex items-center gap-2" style={{ fontSize: '13px' }}>
                {submitting && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                Create Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Delivery Modal */}
      {showDeliveryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-slate-800 font-semibold">New Incoming Delivery</h3>
              <button onClick={() => setShowDeliveryModal(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              {deliveryError && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-red-700" style={{ fontSize: '13px' }}>{deliveryError}</p>
                </div>
              )}
              <div>
                <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Branch</label>
                <div className="w-full px-3 py-2.5 border border-slate-200 rounded-lg bg-slate-100 text-slate-700" style={{ fontSize: '13px' }}>
                  {modalBranch?.name || '—'}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Ref # *</label>
                  <input name="ref" value={deliveryForm.ref} onChange={handleDeliveryField} placeholder="DEL-2026-0001"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Vendor</label>
                  <input name="vendor" value={deliveryForm.vendor} onChange={handleDeliveryField} placeholder="Vendor name"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Items Description *</label>
                <input name="items" value={deliveryForm.items} onChange={handleDeliveryField} placeholder="Bearing Set 6205 ZZ (50 pcs)"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Qty</label>
                  <input name="qty" value={deliveryForm.qty} onChange={handleDeliveryField} placeholder="50 pcs"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>ETA</label>
                  <input name="eta" value={deliveryForm.eta} onChange={handleDeliveryField} type="date"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Courier</label>
                  <input name="courier" value={deliveryForm.courier} onChange={handleDeliveryField} placeholder="JNE"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 pb-6">
              <button onClick={() => setShowDeliveryModal(false)}
                className="px-5 py-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50" style={{ fontSize: '13px' }}>Cancel</button>
              <button onClick={handleDeliverySubmit} disabled={deliverySubmitting}
                className="px-5 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white flex items-center gap-2" style={{ fontSize: '13px' }}>
                {deliverySubmitting && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                Create Delivery
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editRecord && (
        <EditRequestModal
          tableName={editTable}
          record={editRecord}
          fields={editTable === 'orders' ? ORDER_FIELDS : DELIVERY_FIELDS}
          onClose={() => setEditRecord(null)}
          onDirectUpdate={async (data) => {
            if (editTable === 'orders') {
              const updated = await updateOrder(editRecord.id, data);
              setOrders(p => p.map(r => r.id === editRecord.id ? { ...r, ...updated } : r));
            } else {
              const updated = await updateDelivery(editRecord.id, data);
              setDeliveries(p => p.map(r => r.id === editRecord.id ? { ...r, ...updated } : r));
            }
            setEditRecord(null);
          }}
        />
      )}
    </div>
  );
}
