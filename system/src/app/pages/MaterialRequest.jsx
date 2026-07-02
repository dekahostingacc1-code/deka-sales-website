import { useState, useEffect } from 'react';
import {
  Search, Plus, X, ClipboardList, Clock, CheckCircle2, XCircle,
  AlertCircle, Pencil, Trash2, Wallet, ArrowLeftRight, Building2,
  Package, HardHat, MapPin,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { EditRequestModal } from '../components/EditRequestModal';
import {
  fetchMaterialRequests, createMaterialRequest, updateMaterialRequest,
  submitIncomingRequest, fetchAllBranches, fetchStocksByBranch, transferStock,
  createDisbursement, createShipment, fetchProjects,
} from '../services/apiService';
import { formatDate } from '../services/dateUtils';

// ── Constants ─────────────────────────────────────────────────────────────────

const departments = ['Production', 'Maintenance', 'Engineering', 'Procurement', 'Quality Control'];
const units       = ['pcs', 'sheets', 'meters', 'kg', 'liters', 'boxes', 'rolls', 'sets', 'pairs', 'bags'];
const formatPhp   = (v) => `Php ${Number(v).toLocaleString('en-PH')}`;

const emptyFundItem       = { name: '', qty: '', unit: 'pcs' };
const emptyFundForm       = { requested_by: '', dept: '', date_needed: '', priority: 'normal', estimated_cost: '' };
const emptyPaymentDetails = { gcash_number: '', gcash_recipient: '', bank_name: '', account_name: '', account_number: '', branch_address: '' };

const EDIT_FIELDS = [
  { key: 'requested_by', label: 'Requested By' },
  { key: 'dept', label: 'Department', type: 'select', options: departments.map(d => ({ value: d, label: d })) },
  { key: 'date_needed', label: 'Date Needed', type: 'date' },
  { key: 'priority', label: 'Priority', type: 'select', options: ['low','normal','high','urgent'].map(v => ({ value: v, label: v })) },
  { key: 'estimated_cost', label: 'Estimated Cost (Php)', type: 'number' },
  { key: 'status', label: 'Status', type: 'select', options: ['pending','pending approval','waiting for disbursement','approved','rejected','cancelled'].map(v => ({ value: v, label: v })) },
];

const inp = 'w-full px-3 py-2.5 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50 text-slate-800';

// ── Small components ──────────────────────────────────────────────────────────

function TypeCard({ icon: Icon, title, desc, accent, selected, onClick }) {
  return (
    <button onClick={onClick}
      className={`flex-1 rounded-xl border-2 p-4 text-left transition-all ${selected ? `${accent} shadow-sm` : 'border-slate-200 hover:border-slate-300 bg-white'}`}>
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${selected ? 'bg-white/30' : 'bg-slate-100'}`}>
        <Icon className={`w-5 h-5 ${selected ? 'text-white' : 'text-slate-500'}`} />
      </div>
      <p className={`font-semibold mb-1 ${selected ? 'text-white' : 'text-slate-800'}`} style={{ fontSize: '14px' }}>{title}</p>
      <p className={`${selected ? 'text-white/80' : 'text-slate-500'}`} style={{ fontSize: '12px' }}>{desc}</p>
    </button>
  );
}

function TermsNotice({ accepted, onOpen }) {
  return (
    <div className={`flex items-start gap-2.5 p-3 rounded-lg border ${accepted ? 'bg-green-50 border-green-200' : 'bg-white border-slate-200'}`}>
      <div className={`w-4 h-4 rounded flex-shrink-0 mt-0.5 flex items-center justify-center border-2 ${accepted ? 'bg-green-500 border-green-500 text-white' : 'border-slate-300'}`}
        style={{ fontSize: '10px' }}>
        {accepted ? '✓' : ''}
      </div>
      <div className="flex-1">
        {accepted ? (
          <p className="text-green-700 font-medium" style={{ fontSize: '12px' }}>Terms and Conditions accepted.</p>
        ) : (
          <>
            <p className="text-slate-600" style={{ fontSize: '12px' }}>
              You must read and accept the{' '}
              <button type="button" onClick={onOpen} className="text-orange-500 hover:underline font-medium">Terms and Conditions</button>
              {' '}to proceed with this payment method.
            </p>
            <button type="button" onClick={onOpen}
              className="mt-1.5 px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors"
              style={{ fontSize: '11px', fontWeight: 500 }}>
              Review Terms
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function MaterialRequest() {
  const [requests, setRequests]       = useState([]);
  const [loading, setLoading]         = useState(true);
  const [search, setSearch]           = useState('');
  const [statusFilter, setStatus]     = useState('all');
  const [typeFilter, setTypeFilter]   = useState('all');
  const [showModal, setShowModal]     = useState(false);
  const [expandedId, setExpandedId]   = useState(null);
  const [editRecord, setEditRecord]   = useState(null);
  const [submitting, setSubmitting]   = useState(false);
  const [error, setError]             = useState('');
  const [requestType, setRequestType] = useState('');

  // Fund request
  const [paymentMode, setPaymentMode]       = useState('');
  const [paymentDetails, setPaymentDetails] = useState(emptyPaymentDetails);
  const [termsAccepted, setTermsAccepted]   = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [termsScrolled, setTermsScrolled]   = useState(false);
  const [fundForm, setFundForm]             = useState(emptyFundForm);
  const [fundItems, setFundItems]           = useState([{ ...emptyFundItem }]);

  // Stock transfer
  const [allBranches, setAllBranches]           = useState([]);
  const [fromBranch, setFromBranch]             = useState('');
  const [toBranch, setToBranch]                 = useState('');
  const [branchStocks, setBranchStocks]         = useState([]);
  const [stocksLoading, setStocksLoading]       = useState(false);
  const [stockItems, setStockItems]             = useState([]);
  const [transferNote, setTransferNote]         = useState('');
  const [transferPriority, setTransferPriority] = useState('normal');

  // Materials Deployment
  const [projects, setProjects]               = useState([]);
  const [deployProject, setDeployProject]     = useState('');
  const [deployBranch, setDeployBranch]       = useState('');
  const [deployBranchStocks, setDeployBranchStocks] = useState([]);
  const [deployStocksLoading, setDeployStocksLoading] = useState(false);
  const [deployItems, setDeployItems]         = useState([]);
  const [deployNote, setDeployNote]           = useState('');
  const [deployPriority, setDeployPriority]   = useState('normal');

  const currentUser = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();
  const isAdmin = currentUser.role === 'admin';

  // ── Initial load ──────────────────────────────────────────────────────────

  useEffect(() => {
    fetchMaterialRequests().then(setRequests).catch(() => {}).finally(() => setLoading(false));
    fetchAllBranches().then(setAllBranches).catch(() => {});
    fetchProjects().then(setProjects).catch(() => {});
  }, []);

  // ── Stock transfer: load stocks when fromBranch changes ───────────────────

  useEffect(() => {
    if (!fromBranch) { setBranchStocks([]); setStockItems([]); return; }
    setStocksLoading(true);
    fetchStocksByBranch(fromBranch)
      .then(data => { setBranchStocks(data); setStockItems([]); })
      .catch(() => setBranchStocks([]))
      .finally(() => setStocksLoading(false));
  }, [fromBranch]);

  // ── Deployment: load stocks when deployBranch changes ────────────────────

  useEffect(() => {
    if (!deployBranch) { setDeployBranchStocks([]); setDeployItems([]); return; }
    setDeployStocksLoading(true);
    fetchStocksByBranch(deployBranch)
      .then(data => {
        setDeployBranchStocks(data);
        // Pre-populate deploy items list from available stock, qty defaulting to 0
        setDeployItems(data.filter(s => s.qty > 0).map(s => ({
          stock_id:  s.id,
          name:      s.name,
          unit:      s.unit || 'pcs',
          available: s.qty,
          qty:       '',   // user fills this in
        })));
      })
      .catch(() => { setDeployBranchStocks([]); setDeployItems([]); })
      .finally(() => setDeployStocksLoading(false));
  }, [deployBranch]);

  // ── Modal helpers ─────────────────────────────────────────────────────────

  const openModal = () => {
    setError(''); setRequestType('');
    setFundForm(emptyFundForm); setFundItems([{ ...emptyFundItem }]);
    setFromBranch(''); setToBranch(''); setBranchStocks([]); setStockItems([]);
    setTransferNote(''); setTransferPriority('normal');
    setDeployProject(''); setDeployBranch(''); setDeployBranchStocks([]);
    setDeployItems([]); setDeployNote(''); setDeployPriority('normal');
    setPaymentMode(''); setPaymentDetails(emptyPaymentDetails);
    setTermsAccepted(false); setTermsScrolled(false);
    setShowModal(true);
  };

  const handleFundField     = (e) => setFundForm(p => ({ ...p, [e.target.name]: e.target.value }));
  const handleFundItemField = (i, f, v) => setFundItems(p => p.map((it, idx) => idx === i ? { ...it, [f]: v } : it));
  const addFundItem         = () => setFundItems(p => [...p, { ...emptyFundItem }]);
  const removeFundItem      = (i) => { if (fundItems.length > 1) setFundItems(p => p.filter((_, idx) => idx !== i)); };

  const handlePaymentMode   = (mode) => { setPaymentMode(mode); setPaymentDetails(emptyPaymentDetails); setTermsAccepted(false); setTermsScrolled(false); };
  const handlePaymentDetail = (e)    => setPaymentDetails(p => ({ ...p, [e.target.name]: e.target.value }));

  // Stock transfer item helpers
  const addStockItem    = (s) => { if (!stockItems.find(si => si.stock_id === s.id)) setStockItems(p => [...p, { stock_id: s.id, name: s.name, unit: s.unit || 'pcs', qty_available: s.qty, requested_qty: 1 }]); };
  const updateStockQty  = (id, qty) => setStockItems(p => p.map(s => s.stock_id === id ? { ...s, requested_qty: qty } : s));
  const removeStockItem = (id) => setStockItems(p => p.filter(s => s.stock_id !== id));

  // Deployment item helpers
  const updateDeployQty = (stockId, qty) =>
    setDeployItems(p => p.map(s => s.stock_id === stockId ? { ...s, qty } : s));

  // ── Submit ────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    setError('');
    if (!requestType) return setError('Please select a request type.');
    const today = new Date().toISOString().split('T')[0];
    const ref   = `MR-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;

    // ── Fund Request ────────────────────────────────────────────────────────
    if (requestType === 'fund') {
      if (!fundForm.requested_by.trim()) return setError('Requested by is required.');
      if (!fundForm.dept)                return setError('Department is required.');
      const filled = fundItems.filter(i => i.name.trim());
      if (!filled.length)                return setError('At least one item is required.');
      for (const it of filled) {
        if (!it.qty || isNaN(Number(it.qty)) || Number(it.qty) <= 0)
          return setError(`Enter a valid quantity for "${it.name}".`);
      }
      if (!paymentMode) return setError('Mode of payment is required.');
      if (paymentMode === 'gcash') {
        const gcash = paymentDetails.gcash_number.replace(/\D/g, '');
        if (!gcash)                   return setError('GCash Number is required.');
        if (!/^09\d{9}$/.test(gcash)) return setError('Enter a valid 11-digit GCash number (e.g. 09XXXXXXXXX).');
        if (!paymentDetails.gcash_recipient.trim()) return setError('GCash Recipient Name is required.');
        if (!termsAccepted)           return setError('You must accept the Terms and Conditions to proceed.');
      }
      if (paymentMode === 'bank') {
        if (!paymentDetails.bank_name.trim())      return setError('Bank Name is required.');
        if (!paymentDetails.account_name.trim())   return setError('Account Name is required.');
        if (!paymentDetails.account_number.trim()) return setError('Account Number is required.');
        if (!paymentDetails.branch_address.trim()) return setError('Branch Name / Branch Address is required.');
        if (!termsAccepted)                        return setError('You must accept the Terms and Conditions to proceed.');
      }
      const payload = {
        ref, request_type: 'fund',
        requested_by: fundForm.requested_by, dept: fundForm.dept,
        date_requested: today, date_needed: fundForm.date_needed || null,
        priority: fundForm.priority, status: 'pending',
        items: filled.map(i => ({ name: i.name.trim(), qty: Number(i.qty), unit: i.unit })),
        estimated_cost: fundForm.estimated_cost ? Number(fundForm.estimated_cost) : null,
        payment_mode: paymentMode,
        payment_details: paymentMode !== 'cash' ? { ...paymentDetails } : null,
        terms_accepted: paymentMode !== 'cash' ? termsAccepted : null,
      };
      setSubmitting(true);
      try {
        if (isAdmin) {
          const c = await createMaterialRequest({ ...payload, status: 'waiting for disbursement' });
          setRequests(p => [c, ...p]);
          const cost = Number(payload.estimated_cost);
          if (cost > 0) {
            const purpose = filled.map(i => `${i.name} (x${i.qty})`).join(', ');
            await createDisbursement({ ref: payload.ref, requested_by: payload.requested_by, dept: payload.dept, purpose, amount: cost, date_requested: payload.date_requested, status: 'pending', category: 'Procurement' });
          }
        } else {
          const c = await createMaterialRequest({ ...payload, status: 'pending approval' });
          setRequests(p => [c, ...p]);
          await submitIncomingRequest({ module: 'fund_request', ref, request_data: { ...payload, material_request_id: c.id } });
          alert('Fund request submitted and is pending admin approval.');
        }
        setShowModal(false);
      } catch (err) { setError(err.message || 'Failed to submit.'); }
      finally { setSubmitting(false); }
      return;
    }

    // ── Stock Transfer ──────────────────────────────────────────────────────
    if (requestType === 'stock') {
      if (!fromBranch)             return setError('Select the source branch.');
      if (!toBranch)               return setError('Select the destination branch.');
      if (fromBranch === toBranch) return setError('Source and destination cannot be the same.');
      if (!stockItems.length)      return setError('Add at least one item to transfer.');
      for (const s of stockItems) {
        if (!s.requested_qty || Number(s.requested_qty) <= 0)
          return setError(`Enter a valid quantity for "${s.name}".`);
        if (Number(s.requested_qty) > s.qty_available)
          return setError(`"${s.name}" requested qty exceeds available stock (${s.qty_available}).`);
      }
      const fromLabel = allBranches.find(b => String(b.id) === String(fromBranch))?.branch_name || fromBranch;
      const toLabel   = allBranches.find(b => String(b.id) === String(toBranch))?.branch_name   || toBranch;
      const payload = {
        ref, request_type: 'stock',
        requested_by: `${currentUser.username || 'User'} (${currentUser.email || ''})`,
        dept: 'Stock Transfer',
        date_requested: today, date_needed: null,
        priority: transferPriority, status: 'pending',
        from_branch: fromBranch, from_branch_label: fromLabel,
        to_branch: toBranch, to_branch_label: toLabel,
        note: transferNote.trim() || null,
        items: stockItems.map(s => ({ stock_id: s.stock_id, name: s.name, qty: Number(s.requested_qty), unit: s.unit })),
        estimated_cost: null,
      };
      setSubmitting(true);
      try {
        if (isAdmin) {
          const c = await transferStock({ ref, requested_by: `${currentUser.username || 'User'} (${currentUser.email || ''})`, from_branch: Number(fromBranch), to_branch: Number(toBranch), from_branch_label: fromLabel, to_branch_label: toLabel, priority: transferPriority, note: transferNote.trim() || null, items: stockItems.map(s => ({ stock_id: s.stock_id, name: s.name, qty: Number(s.requested_qty), unit: s.unit })) });
          setRequests(p => [c, ...p]);
        } else {
          const mrPayload = { ref, requested_by: currentUser.username || 'User', dept: 'Stock Transfer', date_requested: today, priority: transferPriority, request_type: 'stock', from_branch: Number(fromBranch), to_branch: Number(toBranch), from_branch_label: fromLabel, to_branch_label: toLabel, note: transferNote.trim() || null, items: stockItems.map(s => ({ name: s.name, qty: Number(s.requested_qty), unit: s.unit })) };
          const mr = await createMaterialRequest(mrPayload);
          setRequests(p => [mr, ...p]);
          await submitIncomingRequest({ module: 'stock_transfer', ref, request_data: { ...mrPayload, material_request_id: mr.id, items: stockItems.map(s => ({ stock_id: s.stock_id, name: s.name, qty: Number(s.requested_qty), unit: s.unit })) } });
          alert('Stock transfer request submitted and is pending admin approval.');
        }
        setShowModal(false);
      } catch (err) { setError(err.message || 'Failed to submit.'); }
      finally { setSubmitting(false); }
      return;
    }

    // ── Materials Deployment ────────────────────────────────────────────────
    if (requestType === 'deployment') {
      if (!deployProject) return setError('Select a project site.');
      if (!deployBranch)  return setError('Select the source branch/warehouse.');
      const filledItems = deployItems.filter(i => i.qty && Number(i.qty) > 0);
      if (!filledItems.length) return setError('Enter a quantity for at least one item to deploy.');
      for (const it of filledItems) {
        if (Number(it.qty) > it.available)
          return setError(`"${it.name}" requested qty exceeds available stock (${it.available}).`);
      }
      const proj        = projects.find(p => String(p.id) === String(deployProject));
      const srcBranch   = allBranches.find(b => String(b.id) === String(deployBranch));
      const branchName  = srcBranch?.branch_name || String(deployBranch);
      const projLoc     = proj?.location || '';

      const payload = {
        ref,
        request_type:     'deployment',
        requested_by:     `${currentUser.username || 'User'} (${currentUser.email || ''})`,
        dept:             'Materials Deployment',
        date_requested:   today,
        priority:         deployPriority,
        status:           'pending',
        project_id:       Number(deployProject),
        project_title:    proj?.title || '',
        project_location: projLoc,
        from_branch:      Number(deployBranch),
        from_branch_label: branchName,
        to_branch_label:  projLoc,
        note:             deployNote.trim() || null,
        items:            filledItems.map(i => ({ stock_id: i.stock_id, name: i.name, qty: Number(i.qty), unit: i.unit })),
        estimated_cost:   null,
      };

      setSubmitting(true);
      try {
        if (isAdmin) {
          const c = await createMaterialRequest({ ...payload, status: 'approved' });
          setRequests(p => [c, ...p]);
          const itemsSummary = filledItems.map(i => `${i.name} (x${i.qty})`).join(', ');
          const totalQty = filledItems.reduce((s, i) => s + Number(i.qty), 0);
          await createShipment({ ref, client: proj?.title || '', items: itemsSummary, qty: String(totalQty), destination: projLoc, status: 'processing', project_id: Number(deployProject) }).catch(() => {});
        } else {
          const c = await createMaterialRequest({ ...payload, status: 'pending approval' });
          setRequests(p => [c, ...p]);
          await submitIncomingRequest({ module: 'deployment', ref, request_data: { ...payload, material_request_id: c.id } });
          alert('Materials deployment request submitted and is pending admin approval.');
        }
        setShowModal(false);
      } catch (err) { setError(err.message || 'Failed to submit.'); }
      finally { setSubmitting(false); }
      return;
    }
  };

  // ── Derived ───────────────────────────────────────────────────────────────

  const filtered = requests.filter(r => {
    const q = search.toLowerCase();
    return (r.ref?.toLowerCase().includes(q) || r.requested_by?.toLowerCase().includes(q))
      && (statusFilter === 'all' || r.status === statusFilter)
      && (typeFilter === 'all' || (r.request_type || 'fund') === typeFilter);
  });

  const stats = [
    { label: 'Total',    value: requests.length,                                      icon: ClipboardList, color: 'bg-slate-100 text-slate-600' },
    { label: 'Pending',  value: requests.filter(r => r.status === 'pending').length,  icon: Clock,         color: 'bg-amber-100 text-amber-600' },
    { label: 'Approved', value: requests.filter(r => r.status === 'approved').length, icon: CheckCircle2,  color: 'bg-green-100 text-green-600' },
    { label: 'Rejected', value: requests.filter(r => r.status === 'rejected').length, icon: XCircle,       color: 'bg-red-100 text-red-600' },
  ];

  const availableStocks = branchStocks.filter(s => !stockItems.find(si => si.stock_id === s.id) && s.qty > 0);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">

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

      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" placeholder="Search ref or requester…" value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 text-slate-700" style={{ fontSize: '13px' }} />
        </div>
        <select value={statusFilter} onChange={e => setStatus(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400" style={{ fontSize: '13px' }}>
          <option value="all">All Status</option>
          {['pending','pending approval','waiting for disbursement','approved','rejected'].map(v => (
            <option key={v} value={v}>{v.charAt(0).toUpperCase() + v.slice(1)}</option>
          ))}
        </select>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400" style={{ fontSize: '13px' }}>
          <option value="all">All Types</option>
          <option value="fund">Fund Request</option>
          <option value="stock">Stock Transfer</option>
          <option value="deployment">Materials Deployment</option>
        </select>
        <button onClick={openModal}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors ml-auto"
          style={{ fontSize: '13px', fontWeight: 500 }}>
          <Plus className="w-4 h-4" /> New Request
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
                  {['Ref #','Type','Requested By','Dept / Route','Items','Est. Cost','Priority','Status','Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-slate-500 whitespace-nowrap"
                      style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-300" style={{ fontSize: '14px' }}>No requests found.</td></tr>
                ) : filtered.map(r => (
                  <>
                    <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3 text-orange-500 font-medium" style={{ fontSize: '13px' }}>{r.ref}</td>
                      <td className="px-4 py-3">
                        {r.request_type === 'stock' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-violet-100 text-violet-700 rounded-full" style={{ fontSize: '11px', fontWeight: 500 }}>
                            <ArrowLeftRight className="w-3 h-3" /> Stock Transfer
                          </span>
                        ) : r.request_type === 'deployment' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full" style={{ fontSize: '11px', fontWeight: 500 }}>
                            <HardHat className="w-3 h-3" /> Deployment
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full" style={{ fontSize: '11px', fontWeight: 500 }}>
                            <Wallet className="w-3 h-3" /> Fund Request
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700" style={{ fontSize: '13px' }}>{r.requested_by}</td>
                      <td className="px-4 py-3 text-slate-500" style={{ fontSize: '12px' }}>
                        {r.request_type === 'stock' && r.from_branch_label ? (
                          <span className="flex items-center gap-1"><Building2 className="w-3 h-3 text-slate-400" />{r.from_branch_label} → {r.to_branch_label}</span>
                        ) : r.request_type === 'deployment' ? (
                          <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-orange-400" />{r.from_branch_label} → {r.project_location || r.to_branch_label}</span>
                        ) : r.dept}
                      </td>
                      <td className="px-4 py-3 text-slate-500" style={{ fontSize: '13px' }}>{r.items?.length || 0} item(s)</td>
                      <td className="px-4 py-3 text-slate-700" style={{ fontSize: '13px' }}>
                        {r.estimated_cost ? formatPhp(r.estimated_cost) : (r.total_est ? formatPhp(r.total_est) : '—')}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${r.priority === 'urgent' ? 'bg-red-100 text-red-600' : r.priority === 'high' ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-500'}`}>
                          {r.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => setExpandedId(expandedId === r.id ? null : r.id)}
                            className="text-slate-400 hover:text-orange-500 transition-colors" style={{ fontSize: '12px' }}>
                            {expandedId === r.id ? 'Hide' : 'View'}
                          </button>
                          <button onClick={() => setEditRecord(r)}
                            className="flex items-center gap-1 text-slate-400 hover:text-orange-500 transition-colors" style={{ fontSize: '12px' }}>
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                        </div>
                      </td>
                    </tr>

                    {expandedId === r.id && (
                      <tr key={`${r.id}-exp`} className="bg-slate-50">
                        <td colSpan={9} className="px-6 py-4">
                          {r.request_type === 'stock' && (
                            <div className="flex items-center gap-2 mb-3 p-2 bg-violet-50 rounded-lg" style={{ fontSize: '12px' }}>
                              <Building2 className="w-3.5 h-3.5 text-violet-500" />
                              <span className="font-semibold text-violet-600">{r.from_branch_label}</span>
                              <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400" />
                              <span className="font-semibold text-violet-600">{r.to_branch_label}</span>
                              {r.note && <span className="ml-1 text-slate-400">· {r.note}</span>}
                            </div>
                          )}
                          {r.request_type === 'deployment' && (
                            <div className="flex items-center gap-2 mb-3 p-2 bg-emerald-50 rounded-lg" style={{ fontSize: '12px' }}>
                              <HardHat className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="font-semibold text-emerald-700">{r.project_title}</span>
                              <span className="text-slate-400">·</span>
                              <MapPin className="w-3.5 h-3.5 text-orange-400" />
                              <span className="text-slate-600">{r.project_location}</span>
                              <span className="text-slate-400">· From: {r.from_branch_label}</span>
                              {r.note && <span className="ml-1 text-slate-400">· {r.note}</span>}
                            </div>
                          )}
                          <p className="text-slate-500 mb-2" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Items</p>
                          <div className="grid gap-2 mb-1" style={{ gridTemplateColumns: '1fr 80px 60px' }}>
                            {['Description','Qty','Unit'].map(h => <p key={h} className="text-slate-400" style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase' }}>{h}</p>)}
                          </div>
                          <div className="space-y-1.5">
                            {(r.items || []).map((item, i) => (
                              <div key={i} className="grid gap-2 items-center" style={{ gridTemplateColumns: '1fr 80px 60px' }}>
                                <span className="text-slate-700" style={{ fontSize: '13px' }}><span className="text-slate-300 mr-2">{i + 1}.</span>{item.name}</span>
                                <span className="text-slate-600 font-medium" style={{ fontSize: '13px' }}>{item.qty}</span>
                                <span className="text-slate-400" style={{ fontSize: '12px' }}>{item.unit}</span>
                              </div>
                            ))}
                          </div>
                          {r.creator_username && (
                            <p className="text-slate-400 mt-3" style={{ fontSize: '12px' }}>Created by: {r.creator_username}</p>
                          )}
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── New Request Modal ── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col" style={{ maxHeight: '92vh' }}>

            {/* Modal header — fixed */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 flex-shrink-0">
              <div>
                <h3 className="text-slate-800 font-semibold" style={{ fontSize: '16px' }}>New Material Request</h3>
                <p className="text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>Choose a request type to continue.</p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 p-1"><X className="w-5 h-5" /></button>
            </div>

            {/* Modal body — scrollable */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

              {error && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-red-700" style={{ fontSize: '13px' }}>{error}</p>
                </div>
              )}

              {/* Type selector */}
              <div>
                <p className="text-slate-600 font-medium mb-3" style={{ fontSize: '13px' }}>Select Request Type</p>
                <div className="grid grid-cols-3 gap-3">
                  <TypeCard icon={Wallet} title="Fund Request" desc="Request budget to purchase materials."
                    accent="border-blue-500 bg-blue-500" selected={requestType === 'fund'} onClick={() => setRequestType('fund')} />
                  <TypeCard icon={ArrowLeftRight} title="Stock Transfer" desc="Request items from another branch's warehouse."
                    accent="border-violet-500 bg-violet-500" selected={requestType === 'stock'} onClick={() => setRequestType('stock')} />
                  <TypeCard icon={HardHat} title="Materials Deployment" desc="Deploy materials from a warehouse to a project site."
                    accent="border-emerald-500 bg-emerald-500" selected={requestType === 'deployment'} onClick={() => setRequestType('deployment')} />
                </div>
              </div>

              {/* ── FUND FORM ── */}
              {requestType === 'fund' && (
                <div className="border-t border-slate-100 pt-5 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>Requested By <span className="text-red-400">*</span></label>
                      <input name="requested_by" value={fundForm.requested_by} onChange={handleFundField} placeholder="Full name" className={inp} style={{ fontSize: '13px' }} />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>Department <span className="text-red-400">*</span></label>
                      <select name="dept" value={fundForm.dept} onChange={handleFundField} className={inp} style={{ fontSize: '13px' }}>
                        <option value="">Select dept…</option>
                        {departments.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>Date Needed</label>
                      <input name="date_needed" value={fundForm.date_needed} onChange={handleFundField} type="date" className={inp} style={{ fontSize: '13px' }} />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>Priority</label>
                      <select name="priority" value={fundForm.priority} onChange={handleFundField} className={inp} style={{ fontSize: '13px' }}>
                        {['low','normal','high','urgent'].map(v => <option key={v} value={v}>{v.charAt(0).toUpperCase() + v.slice(1)}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>Estimated Cost (Php)</label>
                    <input name="estimated_cost" value={fundForm.estimated_cost} onChange={handleFundField} type="number" min="0" step="0.01" placeholder="0.00" className={inp} style={{ fontSize: '13px' }} />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-slate-600 font-medium" style={{ fontSize: '12px' }}>Items Needed <span className="text-red-400">*</span></label>
                      <span className="text-slate-400" style={{ fontSize: '11px' }}>{fundItems.length} item(s)</span>
                    </div>
                    <div className="grid gap-2 mb-1.5 px-1" style={{ gridTemplateColumns: '1fr 88px 90px 32px' }}>
                      {['Item Description','Quantity','Unit',''].map(h => (
                        <p key={h} className="text-slate-400" style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</p>
                      ))}
                    </div>
                    <div className="space-y-2">
                      {fundItems.map((item, i) => (
                        <div key={i} className="grid gap-2 items-center" style={{ gridTemplateColumns: '1fr 88px 90px 32px' }}>
                          <input type="text" value={item.name} onChange={e => handleFundItemField(i, 'name', e.target.value)}
                            placeholder={`Item ${i + 1} name…`}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50 text-slate-800" style={{ fontSize: '13px' }} />
                          <input type="number" value={item.qty} onChange={e => handleFundItemField(i, 'qty', e.target.value)}
                            placeholder="0" min="1"
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50 text-slate-800" style={{ fontSize: '13px' }} />
                          <select value={item.unit} onChange={e => handleFundItemField(i, 'unit', e.target.value)}
                            className="w-full px-2 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50 text-slate-700" style={{ fontSize: '12px' }}>
                            {units.map(u => <option key={u} value={u}>{u}</option>)}
                          </select>
                          <button type="button" onClick={() => removeFundItem(i)} disabled={fundItems.length === 1}
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-300 hover:text-red-400 hover:bg-red-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <button type="button" onClick={addFundItem}
                      className="mt-3 flex items-center gap-2 px-3 py-2 text-orange-500 border border-dashed border-orange-300 rounded-lg hover:bg-orange-50 transition-colors w-full justify-center"
                      style={{ fontSize: '13px', fontWeight: 500 }}>
                      <Plus className="w-4 h-4" /> Add Another Item
                    </button>
                  </div>
                  {/* Mode of Payment */}
                  <div>
                    <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>Mode of Payment <span className="text-red-400">*</span></label>
                    <div className="grid grid-cols-3 gap-2">
                      {[{value:'cash',label:'Cash on Hand'},{value:'gcash',label:'GCash'},{value:'bank',label:'Bank Transfer'}].map(({ value, label }) => (
                        <button key={value} type="button" onClick={() => handlePaymentMode(value)}
                          className={`px-3 py-2.5 rounded-lg border-2 text-center transition-all ${paymentMode === value ? 'border-blue-500 bg-blue-50 text-blue-700 font-semibold' : 'border-slate-200 text-slate-600 hover:border-slate-300 bg-white'}`}
                          style={{ fontSize: '13px' }}>{label}</button>
                      ))}
                    </div>
                  </div>
                  {paymentMode === 'gcash' && (
                    <div className="space-y-3 p-4 bg-blue-50/60 border border-blue-100 rounded-xl">
                      <p className="text-blue-700 font-semibold" style={{ fontSize: '12px' }}>GCash Payment Details</p>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-slate-600 mb-1" style={{ fontSize: '12px' }}>GCash Number <span className="text-red-400">*</span></label>
                          <input name="gcash_number" value={paymentDetails.gcash_number}
                            onChange={e => setPaymentDetails(p => ({ ...p, gcash_number: e.target.value.replace(/\D/g, '').slice(0, 11) }))}
                            placeholder="09XXXXXXXXX" inputMode="numeric" className={inp} style={{ fontSize: '13px' }} />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1" style={{ fontSize: '12px' }}>GCash Recipient Name <span className="text-red-400">*</span></label>
                          <input name="gcash_recipient" value={paymentDetails.gcash_recipient} onChange={handlePaymentDetail}
                            placeholder="Recipient full name" className={inp} style={{ fontSize: '13px' }} />
                        </div>
                      </div>
                      <TermsNotice accepted={termsAccepted} onOpen={() => setShowTermsModal(true)} />
                    </div>
                  )}
                  {paymentMode === 'bank' && (
                    <div className="space-y-3 p-4 bg-blue-50/60 border border-blue-100 rounded-xl">
                      <p className="text-blue-700 font-semibold" style={{ fontSize: '12px' }}>Bank Transfer Details</p>
                      <div className="grid grid-cols-2 gap-3">
                        <div><label className="block text-slate-600 mb-1" style={{ fontSize: '12px' }}>Bank Name <span className="text-red-400">*</span></label><input name="bank_name" value={paymentDetails.bank_name} onChange={handlePaymentDetail} placeholder="e.g. BDO, BPI" className={inp} style={{ fontSize: '13px' }} /></div>
                        <div><label className="block text-slate-600 mb-1" style={{ fontSize: '12px' }}>Account Name <span className="text-red-400">*</span></label><input name="account_name" value={paymentDetails.account_name} onChange={handlePaymentDetail} placeholder="Account holder name" className={inp} style={{ fontSize: '13px' }} /></div>
                        <div><label className="block text-slate-600 mb-1" style={{ fontSize: '12px' }}>Account Number <span className="text-red-400">*</span></label><input name="account_number" value={paymentDetails.account_number} onChange={handlePaymentDetail} placeholder="Account number" className={inp} style={{ fontSize: '13px' }} /></div>
                        <div><label className="block text-slate-600 mb-1" style={{ fontSize: '12px' }}>Branch Address <span className="text-red-400">*</span></label><input name="branch_address" value={paymentDetails.branch_address} onChange={handlePaymentDetail} placeholder="e.g. BGC Branch, Taguig" className={inp} style={{ fontSize: '13px' }} /></div>
                      </div>
                      <TermsNotice accepted={termsAccepted} onOpen={() => setShowTermsModal(true)} />
                    </div>
                  )}
                </div>
              )}

              {/* ── STOCK TRANSFER FORM ── */}
              {requestType === 'stock' && (
                <div className="border-t border-slate-100 pt-5 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>From Branch (Source) <span className="text-red-400">*</span></label>
                      <select value={fromBranch} onChange={e => setFromBranch(e.target.value)} className={inp} style={{ fontSize: '13px' }}>
                        <option value="">Select source branch…</option>
                        {allBranches.map(b => <option key={b.id} value={b.id} disabled={String(b.id) === String(toBranch)}>{b.branch_name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>To Branch (Destination) <span className="text-red-400">*</span></label>
                      <select value={toBranch} onChange={e => setToBranch(e.target.value)} className={inp} style={{ fontSize: '13px' }}>
                        <option value="">Select destination branch…</option>
                        {allBranches.map(b => <option key={b.id} value={b.id} disabled={String(b.id) === String(fromBranch)}>{b.branch_name}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>Priority</label>
                      <select value={transferPriority} onChange={e => setTransferPriority(e.target.value)} className={inp} style={{ fontSize: '13px' }}>
                        {['low','normal','high','urgent'].map(v => <option key={v} value={v}>{v.charAt(0).toUpperCase() + v.slice(1)}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>Note (optional)</label>
                      <input type="text" value={transferNote} onChange={e => setTransferNote(e.target.value)}
                        placeholder="Reason for transfer…" className={inp} style={{ fontSize: '13px' }} />
                    </div>
                  </div>
                  {fromBranch && (
                    <div>
                      <label className="block text-slate-600 mb-2 font-medium" style={{ fontSize: '12px' }}>
                        Available Stock — {allBranches.find(b => String(b.id) === String(fromBranch))?.branch_name || fromBranch}
                      </label>
                      {stocksLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <span className="w-5 h-5 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
                        </div>
                      ) : availableStocks.length === 0 && stockItems.length === 0 ? (
                        <div className="py-8 text-center bg-slate-50 rounded-xl border border-slate-200">
                          <Package className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                          <p className="text-slate-400" style={{ fontSize: '13px' }}>No available stock in this branch.</p>
                        </div>
                      ) : (
                        <>
                          {availableStocks.length > 0 && (
                            <div className="border border-slate-200 rounded-xl overflow-hidden mb-3">
                              <div className="bg-slate-50 px-3 py-2 border-b border-slate-100">
                                <p className="text-slate-500" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Click to add items</p>
                              </div>
                              <div className="max-h-44 overflow-y-auto divide-y divide-slate-50">
                                {availableStocks.map(s => (
                                  <div key={s.id} className="flex items-center justify-between px-3 py-2.5 hover:bg-slate-50 transition-colors">
                                    <div>
                                      <p className="text-slate-700 font-medium" style={{ fontSize: '13px' }}>{s.name}</p>
                                      <p className="text-slate-400" style={{ fontSize: '11px' }}>Available: <span className="font-semibold text-green-600">{s.qty}</span> {s.unit || 'pcs'}{s.category && <span className="ml-2 text-slate-300">· {s.category}</span>}</p>
                                    </div>
                                    <button onClick={() => addStockItem(s)}
                                      className="flex items-center gap-1 px-2.5 py-1 bg-violet-500 hover:bg-violet-600 text-white rounded-lg transition-colors flex-shrink-0"
                                      style={{ fontSize: '11px', fontWeight: 500 }}>
                                      <Plus className="w-3 h-3" /> Add
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          {stockItems.length > 0 && (
                            <div>
                              <p className="text-slate-600 font-medium mb-2" style={{ fontSize: '12px' }}>Items to Transfer ({stockItems.length})</p>
                              <div className="space-y-2">
                                {stockItems.map(s => (
                                  <div key={s.stock_id} className="flex items-center gap-3 px-3 py-2.5 bg-violet-50 border border-violet-200 rounded-lg">
                                    <div className="flex-1 min-w-0">
                                      <p className="text-slate-800 font-medium" style={{ fontSize: '13px' }}>{s.name}</p>
                                      <p className="text-slate-400" style={{ fontSize: '11px' }}>Max: {s.qty_available} {s.unit}</p>
                                    </div>
                                    <input type="number" min="1" max={s.qty_available} value={s.requested_qty}
                                      onChange={e => updateStockQty(s.stock_id, e.target.value)}
                                      className="w-20 px-2 py-1.5 border border-violet-300 rounded-lg outline-none focus:border-violet-500 text-center text-slate-800 bg-white"
                                      style={{ fontSize: '13px' }} />
                                    <span className="text-slate-500" style={{ fontSize: '12px' }}>{s.unit}</span>
                                    <button onClick={() => removeStockItem(s.stock_id)}
                                      className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors">
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ── MATERIALS DEPLOYMENT FORM ── */}
              {requestType === 'deployment' && (
                <div className="border-t border-slate-100 pt-5 space-y-4">

                  {/* Project selector */}
                  <div>
                    <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>
                      Project Site <span className="text-red-400">*</span>
                    </label>
                    <select value={deployProject} onChange={e => setDeployProject(e.target.value)} className={inp} style={{ fontSize: '13px' }}>
                      <option value="">Select a project…</option>
                      {projects.filter(p => ['ongoing','planning','active'].includes(p.status)).map(p => (
                        <option key={p.id} value={p.id}>{p.title} — {p.location}</option>
                      ))}
                    </select>
                    {deployProject && (() => {
                      const p = projects.find(pr => String(pr.id) === String(deployProject));
                      return p ? (
                        <div className="mt-2 flex items-center gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                          <span className="text-emerald-700 font-medium" style={{ fontSize: '12px' }}>{p.location}</span>
                          {p.client && <span className="text-emerald-500" style={{ fontSize: '11px' }}>· Client: {p.client}</span>}
                        </div>
                      ) : null;
                    })()}
                  </div>

                  {/* Source branch + priority */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>
                        Source Branch / Warehouse <span className="text-red-400">*</span>
                      </label>
                      <select value={deployBranch} onChange={e => setDeployBranch(e.target.value)} className={inp} style={{ fontSize: '13px' }}>
                        <option value="">Select warehouse…</option>
                        {allBranches.map(b => <option key={b.id} value={b.id}>{b.branch_name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>Priority</label>
                      <select value={deployPriority} onChange={e => setDeployPriority(e.target.value)} className={inp} style={{ fontSize: '13px' }}>
                        {['low','normal','high','urgent'].map(v => <option key={v} value={v}>{v.charAt(0).toUpperCase() + v.slice(1)}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* Note */}
                  <div>
                    <label className="block text-slate-600 mb-1.5 font-medium" style={{ fontSize: '12px' }}>Note (optional)</label>
                    <input type="text" value={deployNote} onChange={e => setDeployNote(e.target.value)}
                      placeholder="Additional deployment instructions…" className={inp} style={{ fontSize: '13px' }} />
                  </div>

                  {/* Stock list from selected branch */}
                  {deployBranch && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-slate-600 font-medium" style={{ fontSize: '12px' }}>
                          Materials to Deploy
                          <span className="text-slate-400 font-normal ml-1" style={{ fontSize: '11px' }}>
                            — from {allBranches.find(b => String(b.id) === String(deployBranch))?.branch_name}
                          </span>
                          <span className="text-red-400 ml-1">*</span>
                        </label>
                        <span className="text-slate-400" style={{ fontSize: '11px' }}>
                          {deployItems.filter(i => i.qty && Number(i.qty) > 0).length} item(s) selected
                        </span>
                      </div>

                      {deployStocksLoading ? (
                        <div className="flex items-center justify-center py-10 bg-slate-50 rounded-xl border border-slate-200">
                          <span className="w-5 h-5 border-2 border-emerald-200 border-t-emerald-500 rounded-full animate-spin mr-3" />
                          <span className="text-slate-400" style={{ fontSize: '13px' }}>Loading stock…</span>
                        </div>
                      ) : deployItems.length === 0 ? (
                        <div className="py-8 text-center bg-slate-50 rounded-xl border border-slate-200">
                          <Package className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                          <p className="text-slate-400" style={{ fontSize: '13px' }}>No available stock in this branch.</p>
                        </div>
                      ) : (
                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                          {/* Column headers */}
                          <div className="grid gap-3 px-4 py-2.5 bg-slate-50 border-b border-slate-100" style={{ gridTemplateColumns: '1fr 120px 80px 70px' }}>
                            {['Item Name','Available','Qty to Deploy','Unit'].map(h => (
                              <p key={h} className="text-slate-400" style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</p>
                            ))}
                          </div>
                          <div className="max-h-64 overflow-y-auto divide-y divide-slate-50">
                            {deployItems.map(item => (
                              <div key={item.stock_id}
                                className={`grid gap-3 items-center px-4 py-3 transition-colors ${item.qty && Number(item.qty) > 0 ? 'bg-emerald-50/50' : 'hover:bg-slate-50/60'}`}
                                style={{ gridTemplateColumns: '1fr 120px 80px 70px' }}>
                                <div className="min-w-0">
                                  <p className="text-slate-800 font-medium truncate" style={{ fontSize: '13px' }}>{item.name}</p>
                                  {item.qty && Number(item.qty) > item.available && (
                                    <p className="text-red-500" style={{ fontSize: '11px' }}>Exceeds available</p>
                                  )}
                                </div>
                                <div>
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${item.available > 10 ? 'bg-green-100 text-green-700' : item.available > 0 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`} style={{ fontSize: '12px' }}>
                                    {item.available} {item.unit}
                                  </span>
                                </div>
                                <input
                                  type="number"
                                  min="0"
                                  max={item.available}
                                  value={item.qty}
                                  onChange={e => updateDeployQty(item.stock_id, e.target.value)}
                                  placeholder="0"
                                  className={`w-full px-2 py-1.5 border rounded-lg outline-none text-center text-slate-800 bg-white ${item.qty && Number(item.qty) > item.available ? 'border-red-300 focus:border-red-500' : 'border-slate-200 focus:border-emerald-400'}`}
                                  style={{ fontSize: '13px' }}
                                />
                                <span className="text-slate-500" style={{ fontSize: '12px' }}>{item.unit}</span>
                              </div>
                            ))}
                          </div>
                          <div className="px-4 py-2 bg-slate-50 border-t border-slate-100">
                            <p className="text-slate-400" style={{ fontSize: '11px' }}>Enter quantity in the "Qty to Deploy" column. Leave 0 or blank to skip an item.</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

            </div>{/* end scrollable body */}

            {/* Modal footer — fixed */}
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-100 flex-shrink-0">
              <button onClick={() => setShowModal(false)}
                className="px-5 py-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors" style={{ fontSize: '13px' }}>
                Cancel
              </button>
              <button onClick={handleSubmit} disabled={submitting || !requestType}
                className="px-5 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white transition-colors flex items-center gap-2"
                style={{ fontSize: '13px', fontWeight: 500 }}>
                {submitting && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                Submit Request
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editRecord && (
        <EditRequestModal
          tableName="material_requests"
          record={editRecord}
          fields={EDIT_FIELDS}
          onClose={() => setEditRecord(null)}
          onDirectUpdate={async (data) => {
            const updated = await updateMaterialRequest(editRecord.id, data);
            setRequests(p => p.map(r => r.id === editRecord.id ? { ...r, ...updated } : r));
            setEditRecord(null);
          }}
        />
      )}

      {/* Terms and Conditions Modal */}
      {showTermsModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col" style={{ maxHeight: '84vh' }}>
            <div className="flex items-center justify-between p-5 border-b border-slate-100 flex-shrink-0">
              <h4 className="text-slate-800 font-semibold" style={{ fontSize: '15px' }}>Terms and Conditions</h4>
              <button onClick={() => setShowTermsModal(false)} className="text-slate-400 hover:text-slate-600 p-1"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-slate-600" style={{ fontSize: '13px' }}
              onScroll={e => { const el = e.currentTarget; if (el.scrollHeight - el.scrollTop - el.clientHeight < 30) setTermsScrolled(true); }}>
              <p className="font-semibold text-slate-800" style={{ fontSize: '14px' }}>Payment Information Liability Terms</p>
              <div><p className="font-medium text-slate-700 mb-1">1. Accuracy of Information</p><p>You are solely responsible for ensuring all payment information — GCash numbers, recipient names, bank names, account names, account numbers, and branch information — is accurate, complete, and current at the time of submission.</p></div>
              <div><p className="font-medium text-slate-700 mb-1">2. Liability for Incorrect Information</p><p className="font-semibold text-red-600 mb-1">You will be held liable for inputting incorrect information on payment info.</p><p>Any financial loss, failed disbursements, misdirected funds, or delays resulting from incorrect payment details you provided are your sole responsibility. Management reserves the right to hold you accountable for any resulting damages or losses.</p></div>
              <div><p className="font-medium text-slate-700 mb-1">3. No Recovery Guarantee</p><p>Once funds are disbursed to the payment details you provided, Deka Sales cannot guarantee the recovery of misdirected payments.</p></div>
              <div><p className="font-medium text-slate-700 mb-1">4. Authorization</p><p>By accepting these terms, you confirm that the account or number you provided is valid, active, and you are authorized to direct company funds to it.</p></div>
              <div><p className="font-medium text-slate-700 mb-1">5. Data Usage</p><p>Your payment information will be used solely for processing this fund request and will not be shared with unauthorized parties.</p></div>
              <div><p className="font-medium text-slate-700 mb-1">6. Company Policy</p><p>Submitting inaccurate payment information is a violation of company policy and may result in disciplinary action.</p></div>
              <p className="text-slate-400 italic" style={{ fontSize: '12px' }}>Scroll to the bottom and check the box below to confirm you have read and understood these terms in full.</p>
            </div>
            <div className="p-5 border-t border-slate-100 flex-shrink-0 space-y-3">
              {!termsScrolled && <p className="text-center text-slate-400" style={{ fontSize: '12px' }}>↓ Scroll to the bottom to enable the checkbox</p>}
              <label className={`flex items-center gap-2.5 p-3 rounded-lg border select-none ${termsScrolled ? 'cursor-pointer border-slate-200 hover:bg-slate-50' : 'cursor-not-allowed border-slate-100 opacity-40'}`}>
                <input type="checkbox" checked={termsAccepted} disabled={!termsScrolled}
                  onChange={e => setTermsAccepted(e.target.checked)} className="w-4 h-4 flex-shrink-0" />
                <span className="text-slate-700" style={{ fontSize: '13px' }}>I have read and agree to the Terms and Conditions</span>
              </label>
              <button onClick={() => setShowTermsModal(false)}
                className={`w-full py-2.5 rounded-lg font-medium transition-colors ${termsAccepted ? 'bg-orange-500 hover:bg-orange-600 text-white' : 'bg-slate-100 text-slate-400 cursor-default'}`}
                style={{ fontSize: '13px' }}>
                {termsAccepted ? 'Confirmed — Close' : 'Accept the terms above to continue'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
