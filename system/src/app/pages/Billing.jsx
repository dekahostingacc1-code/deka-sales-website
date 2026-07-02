import { useState, useEffect } from 'react';
import { Navigate } from 'react-router';
import { Search, Plus, X, Download, Receipt, Clock, CheckCircle2, AlertCircle, Pencil } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { EditRequestModal } from '../components/EditRequestModal';
import { FinanceNav } from '../components/FinanceNav';
import { fetchInvoices, createInvoice, updateInvoice } from '../services/apiService';
import { formatDate } from '../services/dateUtils';

const INVOICE_FIELDS = [
  { key: 'ref', label: 'Ref #' },
  { key: 'client', label: 'Client' },
  { key: 'address', label: 'Address', wide: true },
  { key: 'issue_date', label: 'Issue Date', type: 'date' },
  { key: 'due_date', label: 'Due Date', type: 'date' },
  { key: 'paid_date', label: 'Paid Date', type: 'date' },
  { key: 'status', label: 'Status', type: 'select', options: ['unpaid','paid','overdue','cancelled'].map(v => ({ value: v, label: v })) },
  { key: 'payment_method', label: 'Payment Method' },
];

const formatRp = (v) => `Php ${Number(v).toLocaleString('id-ID')}`;

const emptyForm = { ref: '', client: '', address: '', issue_date: '', due_date: '', payment_method: '', items: [{ description: '', quantity: 1, unit_price: '' }] };

export function Billing() {
  const currentUser = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [editRecord, setEditRecord] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchInvoices().then(setInvoices).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleField = (e) => setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const handleItemField = (i, field, value) => {
    setForm((p) => {
      const items = [...p.items];
      items[i] = { ...items[i], [field]: value };
      return { ...p, items };
    });
  };

  const addItem = () => setForm((p) => ({ ...p, items: [...p.items, { description: '', quantity: 1, unit_price: '' }] }));
  const removeItem = (i) => setForm((p) => ({ ...p, items: p.items.filter((_, idx) => idx !== i) }));

  const calcSubtotal = () => form.items.reduce((s, item) => s + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0), 0);
  const calcTax = () => Math.round(calcSubtotal() * 0.11);
  const calcTotal = () => calcSubtotal() + calcTax();

  const handleSubmit = async () => {
    setError('');
    if (!form.ref.trim()) return setError('Reference number is required.');
    if (!form.client.trim()) return setError('Client name is required.');
    if (!form.address.trim()) return setError('Address is required.');
    if (!form.issue_date) return setError('Issue date is required.');
    if (!form.due_date) return setError('Due date is required.');
    if (form.items.some((i) => !i.description.trim())) return setError('All items need a description.');

    const subtotal = calcSubtotal();
    const tax = calcTax();
    const total = calcTotal();
    const items = form.items.map((i) => ({
      description: i.description,
      quantity: Number(i.quantity),
      unit_price: Number(i.unit_price),
      total: Number(i.quantity) * Number(i.unit_price),
    }));

    setSubmitting(true);
    try {
      const created = await createInvoice({ ...form, subtotal, tax, total, status: 'unpaid', items });
      setInvoices((p) => [created, ...p]);
      setShowModal(false);
      setForm(emptyForm);
    } catch (err) {
      setError(err.message || 'Failed to create invoice.');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = invoices.filter((inv) => {
    const q = search.toLowerCase();
    const matchSearch = inv.ref?.toLowerCase().includes(q) || inv.client?.toLowerCase().includes(q);
    const matchStatus = statusFilter === 'all' || inv.status === statusFilter;
    return matchSearch && matchStatus;
  });

  if (currentUser.role !== 'admin' && currentUser.role !== 'accounting') return <Navigate to="/" replace />;

  const totalOutstanding = invoices.filter((i) => i.status === 'unpaid' || i.status === 'overdue').reduce((s, i) => s + Number(i.total), 0);
  const totalPaid = invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + Number(i.total), 0);

  return (
    <div className="space-y-5">
      {/* Finance Nav */}
      <FinanceNav active="billing" />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Invoices', value: invoices.length, icon: Receipt, color: 'bg-rose-100 text-rose-600' },
          { label: 'Outstanding', value: formatRp(totalOutstanding), icon: Clock, color: 'bg-amber-100 text-amber-600' },
          { label: 'Total Paid', value: formatRp(totalPaid), icon: CheckCircle2, color: 'bg-green-100 text-green-600' },
          { label: 'Overdue', value: invoices.filter((i) => i.status === 'overdue').length, icon: AlertCircle, color: 'bg-red-100 text-red-600' },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${s.color}`}><s.icon className="w-5 h-5" /></div>
            <div className="min-w-0">
              <p className="text-slate-800 font-semibold truncate" style={{ fontSize: typeof s.value === 'string' && s.value.length > 12 ? '12px' : '20px' }}>{s.value}</p>
              <p className="text-slate-400" style={{ fontSize: '11px' }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" placeholder="Search ref or client…" value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 text-slate-700" style={{ fontSize: '13px' }} />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400" style={{ fontSize: '13px' }}>
          <option value="all">All Status</option>
          <option value="paid">Paid</option>
          <option value="unpaid">Unpaid</option>
          <option value="overdue">Overdue</option>
        </select>
        <button onClick={() => { setShowModal(true); setError(''); setForm(emptyForm); }}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors ml-auto"
          style={{ fontSize: '13px', fontWeight: 500 }}>
          <Plus className="w-4 h-4" /> New Invoice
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
                  {['Ref #', 'Client', 'Subtotal', 'Tax', 'Total', 'Issue Date', 'Due Date', 'Status', 'Actions'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-slate-500 whitespace-nowrap"
                      style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-300" style={{ fontSize: '14px' }}>No invoices found.</td></tr>
                ) : filtered.map((inv) => (
                  <tr key={inv.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3 text-orange-500 font-medium" style={{ fontSize: '13px' }}>{inv.ref}</td>
                    <td className="px-4 py-3 text-slate-700" style={{ fontSize: '13px' }}>{inv.client}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap" style={{ fontSize: '13px' }}>{formatRp(inv.subtotal)}</td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '13px' }}>{formatRp(inv.tax)}</td>
                    <td className="px-4 py-3 text-slate-800 font-semibold whitespace-nowrap" style={{ fontSize: '13px' }}>{formatRp(inv.total)}</td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '13px' }}>{formatDate(inv.issue_date)}</td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap" style={{ fontSize: '13px' }}>{formatDate(inv.due_date)}</td>
                    <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => setSelectedInvoice(selectedInvoice?.id === inv.id ? null : inv)}
                          className="text-slate-400 hover:text-orange-500 transition-colors" style={{ fontSize: '12px' }}>
                          {selectedInvoice?.id === inv.id ? 'Hide' : 'View'}
                        </button>
                        <button onClick={() => setEditRecord(inv)}
                          className="flex items-center gap-1 text-slate-400 hover:text-orange-500 transition-colors" style={{ fontSize: '12px' }}>
                          <Pencil className="w-3 h-3" /> Edit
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

      {/* Invoice Detail */}
      {selectedInvoice && (
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-slate-800 font-semibold" style={{ fontSize: '15px' }}>{selectedInvoice.ref} — {selectedInvoice.client}</h3>
            <button onClick={() => setSelectedInvoice(null)} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
          </div>
          <p className="text-slate-500 mb-4" style={{ fontSize: '13px' }}>{selectedInvoice.address}</p>
          <table className="w-full mb-4">
            <thead>
              <tr className="border-b border-slate-100">
                {['Description', 'Qty', 'Unit Price', 'Total'].map((h) => (
                  <th key={h} className="pb-2 text-left text-slate-400" style={{ fontSize: '12px' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(selectedInvoice.items || []).map((item, i) => (
                <tr key={i} className="border-b border-slate-50">
                  <td className="py-2 text-slate-700" style={{ fontSize: '13px' }}>{item.description}</td>
                  <td className="py-2 text-slate-500" style={{ fontSize: '13px' }}>{item.quantity}</td>
                  <td className="py-2 text-slate-500" style={{ fontSize: '13px' }}>{formatRp(item.unit_price)}</td>
                  <td className="py-2 text-slate-800 font-medium" style={{ fontSize: '13px' }}>{formatRp(item.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-col items-end gap-1">
            <p className="text-slate-500" style={{ fontSize: '13px' }}>Subtotal: {formatRp(selectedInvoice.subtotal)}</p>
            <p className="text-slate-500" style={{ fontSize: '13px' }}>Tax (11%): {formatRp(selectedInvoice.tax)}</p>
            <p className="text-slate-800 font-semibold" style={{ fontSize: '15px' }}>Total: {formatRp(selectedInvoice.total)}</p>
          </div>
        </div>
      )}

      {/* Create Invoice Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-slate-800 font-semibold">New Invoice</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              {error && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-red-700" style={{ fontSize: '13px' }}>{error}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Ref # *</label>
                  <input name="ref" value={form.ref} onChange={handleField} placeholder="INV-2026-0001"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Client *</label>
                  <input name="client" value={form.client} onChange={handleField} placeholder="PT. Client Name"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Client Address *</label>
                <input name="address" value={form.address} onChange={handleField} placeholder="Fortune Champaca 1 Street, Marikina"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Issue Date *</label>
                  <input name="issue_date" value={form.issue_date} onChange={handleField} type="date"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Due Date *</label>
                  <input name="due_date" value={form.due_date} onChange={handleField} type="date"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1" style={{ fontSize: '13px' }}>Payment Method</label>
                  <input name="payment_method" value={form.payment_method} onChange={handleField} placeholder="Bank Transfer"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                </div>
              </div>

              {/* Invoice Items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-slate-600" style={{ fontSize: '13px' }}>Invoice Items</label>
                  <button onClick={addItem} className="text-orange-500 hover:text-orange-600" style={{ fontSize: '12px' }}>+ Add Item</button>
                </div>
                <div className="space-y-2">
                  {form.items.map((item, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-6">
                        <input value={item.description} onChange={(e) => handleItemField(i, 'description', e.target.value)} placeholder="Item description"
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                      </div>
                      <div className="col-span-2">
                        <input value={item.quantity} onChange={(e) => handleItemField(i, 'quantity', e.target.value)} type="number" placeholder="Qty"
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                      </div>
                      <div className="col-span-3">
                        <input value={item.unit_price} onChange={(e) => handleItemField(i, 'unit_price', e.target.value)} type="number" placeholder="Unit price"
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50" style={{ fontSize: '13px' }} />
                      </div>
                      <div className="col-span-1 flex justify-center">
                        {form.items.length > 1 && (
                          <button onClick={() => removeItem(i)} className="text-slate-300 hover:text-red-400"><X className="w-4 h-4" /></button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col items-end mt-3 gap-1">
                  <p className="text-slate-500" style={{ fontSize: '12px' }}>Subtotal: {formatRp(calcSubtotal())}</p>
                  <p className="text-slate-500" style={{ fontSize: '12px' }}>Tax (11%): {formatRp(calcTax())}</p>
                  <p className="text-slate-800 font-semibold" style={{ fontSize: '14px' }}>Total: {formatRp(calcTotal())}</p>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 pb-6">
              <button onClick={() => setShowModal(false)}
                className="px-5 py-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50" style={{ fontSize: '13px' }}>Cancel</button>
              <button onClick={handleSubmit} disabled={submitting}
                className="px-5 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white flex items-center gap-2" style={{ fontSize: '13px' }}>
                {submitting && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                Create Invoice
              </button>
            </div>
          </div>
        </div>
      )}

      {editRecord && (
        <EditRequestModal
          tableName="invoices"
          record={editRecord}
          fields={INVOICE_FIELDS}
          onClose={() => setEditRecord(null)}
          onDirectUpdate={async (data) => {
            const updated = await updateInvoice(editRecord.id, data);
            setInvoices(p => p.map(r => r.id === editRecord.id ? { ...r, ...updated } : r));
            setEditRecord(null);
          }}
        />
      )}
    </div>
  );
}
