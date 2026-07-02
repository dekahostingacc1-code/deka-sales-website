import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router';
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  DollarSign, PackageSearch, Truck, ClipboardList, Wallet, Receipt,
  TrendingUp, TrendingDown, Clock, ChevronDown, RefreshCw, Bell,
  ChevronLeft, ChevronRight,
  ShieldCheck, Users, Building2, ArrowRight,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import {
  fetchDashboardSummary,
  fetchDashboardRevenue,
  fetchDashboardLogistics,
  fetchDashboardActivities,
  fetchEditRequests,
  fetchAllBranches,
} from '../services/apiService';
import { useNotifications } from '../services/notificationContext';

// ── Constants ─────────────────────────────────────────────────────────────────

const iconMap = { DollarSign, PackageSearch, Truck, ClipboardList, Wallet, Receipt };

const CATEGORY_COLORS = {
  approval:     { bg: 'bg-orange-100', text: 'text-orange-600', dot: 'bg-orange-400' },
  shipment:     { bg: 'bg-sky-100',    text: 'text-sky-600',    dot: 'bg-sky-400' },
  disbursement: { bg: 'bg-pink-100',   text: 'text-pink-600',   dot: 'bg-pink-400' },
  request:      { bg: 'bg-purple-100', text: 'text-purple-600', dot: 'bg-purple-400' },
};

const ALERTS_PER_PAGE = 10;

function formatRelativeTime(ts) {
  const diff = Date.now() - new Date(ts).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

// ── System Alerts (notifications) ────────────────────────────────────────────

function SystemAlertsPanel() {
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(notifications.length / ALERTS_PER_PAGE));
  const paged = notifications.slice((page - 1) * ALERTS_PER_PAGE, page * ALERTS_PER_PAGE);

  // Reset to page 1 when new notifications arrive
  useEffect(() => { setPage(1); }, [notifications.length]);

  if (notifications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 gap-2">
        <Bell className="w-8 h-8 text-slate-200" />
        <p className="text-slate-300" style={{ fontSize: '13px' }}>No notifications yet</p>
      </div>
    );
  }

  return (
    <div>
      <div className="space-y-1">
        {paged.map((n) => {
          const col = CATEGORY_COLORS[n.category] || { bg: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400' };
          return (
            <button
              key={n.id}
              onClick={() => markRead(n.id)}
              className={`w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-lg transition-colors hover:bg-slate-50 ${!n.is_read ? 'bg-orange-50/60' : ''}`}
            >
              <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${!n.is_read ? col.dot : 'bg-slate-200'}`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <p className={`truncate ${!n.is_read ? 'text-slate-800 font-semibold' : 'text-slate-700'}`}
                    style={{ fontSize: '13px' }}>{n.title}</p>
                  <span className={`px-1.5 py-0.5 rounded-full whitespace-nowrap ${col.bg} ${col.text}`}
                    style={{ fontSize: '10px', fontWeight: 600 }}>
                    {n.category}
                  </span>
                </div>
                <p className="text-slate-500 truncate" style={{ fontSize: '12px' }}>{n.message}</p>
                <p className="text-slate-300 mt-0.5" style={{ fontSize: '11px' }}>{formatRelativeTime(n.created_at)}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="w-4 h-4 text-slate-500" />
          </button>
          <span className="text-slate-400" style={{ fontSize: '12px' }}>
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="w-4 h-4 text-slate-500" />
          </button>
        </div>
      )}
    </div>
  );
}

const RANGES = [
  { value: '1d', label: '1 Day' },
  { value: '1w', label: '1 Week' },
  { value: '1m', label: '1 Month' },
  { value: '3m', label: '3 Months' },
  { value: '6m', label: '6 Months' },
  { value: '1y', label: '1 Year' },
];

// Logistics chart only supports month-level and above granularity
const LOGISTICS_RANGES = RANGES.filter(r => !['1d', '1w'].includes(r.value));

// ── Helpers ───────────────────────────────────────────────────────────────────

const formatCurrency = (v) => {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000)     return `${(v / 1_000).toFixed(0)}K`;
  return v?.toString() || '0';
};

const formatPhp = (v) => `Php ${Number(v || 0).toLocaleString('en-PH')}`;

// ── Sub-components ────────────────────────────────────────────────────────────

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white rounded-lg shadow-lg border border-slate-200 p-3">
      <p className="text-slate-600 mb-2" style={{ fontSize: '12px', fontWeight: 600 }}>{label}</p>
      {payload.map((entry, i) => (
        <p key={i} style={{ fontSize: '12px', color: entry.color }}>
          {entry.name}: Php {formatCurrency(entry.value)}
        </p>
      ))}
    </div>
  );
}

function LogisticsTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white rounded-lg shadow-lg border border-slate-200 p-3">
      <p className="text-slate-600 mb-2" style={{ fontSize: '12px', fontWeight: 600 }}>{label}</p>
      {payload.map((entry, i) => (
        <p key={i} style={{ fontSize: '12px', color: entry.color }}>
          {entry.name}: {entry.value}
        </p>
      ))}
    </div>
  );
}

// Range selector dropdown
function RangeSelector({ value, onChange, loading, ranges = RANGES }) {
  const [open, setOpen] = useState(false);
  const current = ranges.find(r => r.value === value) || ranges[0];
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        disabled={loading}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50"
        style={{ fontSize: '12px', fontWeight: 500, color: '#475569' }}
      >
        {loading
          ? <RefreshCw className="w-3 h-3 animate-spin" />
          : current.label
        }
        <ChevronDown className="w-3 h-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 w-32 bg-white rounded-xl shadow-lg border border-slate-200 py-1 z-20">
            {ranges.map(r => (
              <button
                key={r.value}
                onClick={() => { onChange(r.value); setOpen(false); }}
                className={`w-full text-left px-3 py-2 transition-colors hover:bg-slate-50 ${r.value === value ? 'text-orange-500 font-medium' : 'text-slate-600'}`}
                style={{ fontSize: '12px' }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// Stat summary row above charts
function StatBar({ income, expense, totalInvoices, unpaidInvoices, disbursed }) {
  const net = income - expense;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
      {[
        { label: 'Total Income',    value: formatPhp(income),        color: 'text-blue-600',  bg: 'bg-blue-50' },
        { label: 'Total Expense',   value: formatPhp(expense),       color: 'text-orange-600',bg: 'bg-orange-50' },
        { label: 'Net',             value: formatPhp(net),           color: net >= 0 ? 'text-green-600' : 'text-red-500', bg: net >= 0 ? 'bg-green-50' : 'bg-red-50' },
        { label: 'Unpaid Invoices', value: formatPhp(unpaidInvoices),color: 'text-rose-600',  bg: 'bg-rose-50' },
      ].map(s => (
        <div key={s.label} className={`${s.bg} rounded-xl px-4 py-3`}>
          <p className="text-slate-500 mb-0.5" style={{ fontSize: '11px' }}>{s.label}</p>
          <p className={`${s.color} font-semibold truncate`} style={{ fontSize: '14px' }}>{s.value}</p>
        </div>
      ))}
    </div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────

export function Dashboard() {
  const currentUser = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();
  const isAdmin            = currentUser.role === 'admin';
  const isAccounting       = currentUser.role === 'accounting';
  const isAdminOrAccounting = isAdmin || isAccounting;

  const [summary,    setSummary]    = useState(null);
  const [activities, setActivities] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [branches,   setBranches]   = useState([]);
  const [pendingReqs, setPendingReqs] = useState([]);

  const { notifications, unreadCount, markAllRead } = useNotifications();

  // Separate range states + data for each chart
  const [revenueRange,   setRevenueRange]   = useState('1m');
  const [logisticsRange, setLogisticsRange] = useState('1m');
  const [revenueData,    setRevenueData]    = useState([]);
  const [logisticsData,  setLogisticsData]  = useState([]);
  const [loadingRevenue,   setLoadingRevenue]   = useState(false);
  const [loadingLogistics, setLoadingLogistics] = useState(false);

  // Admin/accounting: 'all' = all branches; branch id string = specific branch.
  // Staff: unused — charts always use their assigned branch via branchParam().
  const [chartBranch, setChartBranch] = useState('all');

  // branchId passed to chart fetch functions:
  //   null     → all branches (admin/accounting "All Branches" mode)
  //   number   → specific branch (admin/accounting branch filter)
  //   undefined → use localStorage branchParam() (staff)
  const effectiveBranchId = isAdminOrAccounting
    ? (chartBranch === 'all' ? null : Number(chartBranch))
    : undefined;

  // Initial load — summary, activities; admin/accounting also fetch branches + pending edits
  useEffect(() => {
    const loads = [fetchDashboardSummary(), fetchDashboardActivities()];
    if (isAdminOrAccounting) {
      loads.push(fetchEditRequests(), fetchAllBranches());
    }
    Promise.allSettled(loads).then(([s, ac, req, br]) => {
      if (s?.status   === 'fulfilled') setSummary(s.value);
      if (ac?.status  === 'fulfilled') setActivities(ac.value);
      if (req?.status === 'fulfilled') setPendingReqs(req.value.filter(r => r.status === 'pending'));
      if (br?.status  === 'fulfilled') setBranches(br.value);
      setLoadingInit(false);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Revenue chart — refetch when range or chartBranch changes
  const loadRevenue = useCallback((range) => {
    setLoadingRevenue(true);
    fetchDashboardRevenue(range, effectiveBranchId)
      .then(setRevenueData)
      .catch(() => {})
      .finally(() => setLoadingRevenue(false));
  }, [effectiveBranchId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { loadRevenue(revenueRange); }, [revenueRange, loadRevenue]);

  // Logistics chart — refetch when range or chartBranch changes
  const loadLogistics = useCallback((range) => {
    setLoadingLogistics(true);
    fetchDashboardLogistics(range, effectiveBranchId)
      .then(data => setLogisticsData(data.summary || []))
      .catch(() => {})
      .finally(() => setLoadingLogistics(false));
  }, [effectiveBranchId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { loadLogistics(logisticsRange); }, [logisticsRange, loadLogistics]);

  const moduleCards = summary?.moduleCards || [];
  const counts      = summary?.moduleCounts || {};

  if (loadingInit) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* ── Admin / Accounting overview banner ───────────────────────────────── */}
      {isAdminOrAccounting && (
        <div className="bg-slate-900 rounded-xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <ShieldCheck className="w-4 h-4 text-orange-400" />
              <span className="text-orange-400 font-semibold"
                style={{ fontSize: '12px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                {isAdmin ? 'Admin View' : 'Accounting View'} — All Branches
              </span>
            </div>
            <p className="text-white font-semibold" style={{ fontSize: '18px' }}>Operations Overview</p>
            <p className="text-slate-400" style={{ fontSize: '12px' }}>
              Full visibility across {branches.length} branch{branches.length !== 1 ? 'es' : ''} · All transaction data
            </p>
          </div>
          {branches.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {branches.map(b => (
                <span key={b.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg"
                  style={{ fontSize: '12px' }}>
                  <Building2 className="w-3 h-3" /> {b.branch_name}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Pending edit-requests alert (admin / accounting) ─────────────────── */}
      {isAdminOrAccounting && pendingReqs.length > 0 && (
        <Link
          to="/admin/approvals"
          className="flex items-center gap-4 bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 hover:bg-amber-100 transition-colors group"
        >
          <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-5 h-5 text-amber-600" />
          </div>
          <div className="flex-1">
            <p className="text-amber-800 font-semibold" style={{ fontSize: '14px' }}>
              {pendingReqs.length} Pending Edit Request{pendingReqs.length !== 1 ? 's' : ''} Awaiting Your Approval
            </p>
            <p className="text-amber-600" style={{ fontSize: '12px' }}>
              Employees or managers have submitted edit requests — click to review
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-amber-400 group-hover:text-amber-600 transition-colors" />
        </Link>
      )}

      {/* ── Module cards ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {moduleCards.map((card) => {
          const IconComp = iconMap[card.icon] || DollarSign;
          return (
            <Link
              key={card.path}
              to={card.path}
              className="bg-white rounded-xl p-4 border border-slate-200 hover:shadow-md hover:border-slate-300 transition-all group"
            >
              <div className={`w-9 h-9 ${card.color} rounded-lg flex items-center justify-center mb-3`}>
                <IconComp style={{ width: '18px', height: '18px', color: 'white' }} />
              </div>
              <p className="text-slate-800" style={{ fontSize: '22px', fontWeight: 700, lineHeight: '1.2' }}>
                {card.count}
              </p>
              <p className="text-slate-500 mt-0.5 mb-1" style={{ fontSize: '12px', fontWeight: 500 }}>{card.label}</p>
              <p className="text-slate-400 truncate" style={{ fontSize: '11px' }}>{card.sub}</p>
            </Link>
          );
        })}
      </div>

      {/* ── Financial summary bar ─────────────────────────────────────────────── */}
      <StatBar
        income={Number(counts.total_income || 0)}
        expense={Number(counts.total_expense || 0)}
        unpaidInvoices={Number(counts.total_unpaid_invoices || 0)}
        disbursed={Number(counts.total_disbursed || 0)}
      />

      {/* ── Quick-nav cards (admin / accounting only) ────────────────────────── */}
      {isAdminOrAccounting && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { to: '/admin/approvals', icon: ShieldCheck, label: 'Edit Approvals',  sub: pendingReqs.length > 0 ? `${pendingReqs.length} pending` : 'No pending', color: 'bg-amber-500'  },
            { to: '/admin/users',     icon: Users,       label: 'User Management', sub: 'Manage accounts',       color: 'bg-slate-700'  },
            { to: '/accounting',      icon: DollarSign,  label: 'Accounting',      sub: 'All branch financials', color: 'bg-blue-500'   },
            { to: '/billing',         icon: Receipt,     label: 'Billing',         sub: 'Invoices & payments',   color: 'bg-violet-500' },
          ].map(card => (
            <Link
              key={card.to}
              to={card.to}
              className="bg-white rounded-xl p-4 border border-slate-200 hover:shadow-md hover:border-slate-300 transition-all"
            >
              <div className={`w-9 h-9 ${card.color} rounded-lg flex items-center justify-center mb-3`}>
                <card.icon style={{ width: '18px', height: '18px', color: 'white' }} />
              </div>
              <p className="text-slate-800 font-semibold" style={{ fontSize: '14px' }}>{card.label}</p>
              <p className="text-slate-400" style={{ fontSize: '11px', marginTop: '2px' }}>{card.sub}</p>
            </Link>
          ))}
        </div>
      )}

      {/* ── Chart branch scope selector (admin / accounting only) ────────────── */}
      {isAdminOrAccounting && branches.length > 0 && (
        <div className="flex items-center gap-3 bg-white rounded-xl border border-slate-200 px-4 py-3">
          <Building2 className="w-4 h-4 text-slate-400 flex-shrink-0" />
          <span className="text-slate-500" style={{ fontSize: '13px' }}>Chart scope:</span>
          <select
            value={chartBranch}
            onChange={e => setChartBranch(e.target.value)}
            className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-700 outline-none focus:border-orange-400"
            style={{ fontSize: '13px' }}
          >
            <option value="all">All Branches</option>
            {branches.map(b => (
              <option key={b.id} value={String(b.id)}>{b.branch_name}</option>
            ))}
          </select>
          <span className="text-slate-300 ml-auto" style={{ fontSize: '12px' }}>
            Applies to Revenue and Logistics charts
          </span>
        </div>
      )}

      {/* ── Charts row ───────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* Revenue vs Expense */}
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-slate-800 font-semibold" style={{ fontSize: '15px' }}>Revenue vs Expense</h3>
              <p className="text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>
                Live data from transactions · {RANGES.find(r => r.value === revenueRange)?.label}
              </p>
            </div>
            <RangeSelector value={revenueRange} onChange={setRevenueRange} loading={loadingRevenue} />
          </div>

          {loadingRevenue ? (
            <div className="flex items-center justify-center h-52">
              <span className="w-6 h-6 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
            </div>
          ) : revenueData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-52 gap-2">
              <DollarSign className="w-8 h-8 text-slate-200" />
              <p className="text-slate-300" style={{ fontSize: '13px' }}>No transaction data for this period</p>
              <p className="text-slate-300" style={{ fontSize: '11px' }}>Add transactions in the Accounting module</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={revenueData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#f97316" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={formatCurrency} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#3b82f6" strokeWidth={2} fill="url(#revGrad)" />
                <Area type="monotone" dataKey="expense" name="Expense" stroke="#f97316" strokeWidth={2} fill="url(#expGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Logistics Volume */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-slate-800 font-semibold" style={{ fontSize: '15px' }}>Logistics Volume</h3>
              <p className="text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>
                Incoming vs Outgoing · {RANGES.find(r => r.value === logisticsRange)?.label}
              </p>
            </div>
            <RangeSelector value={logisticsRange} onChange={setLogisticsRange} loading={loadingLogistics} ranges={LOGISTICS_RANGES} />
          </div>

          {loadingLogistics ? (
            <div className="flex items-center justify-center h-52">
              <span className="w-6 h-6 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
            </div>
          ) : logisticsData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-52 gap-2">
              <Truck className="w-8 h-8 text-slate-200" />
              <p className="text-slate-300" style={{ fontSize: '13px' }}>No logistics data for this period</p>
              <p className="text-slate-300" style={{ fontSize: '11px' }}>Add orders or shipments to see volume</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={logisticsData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }} barSize={10}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="week" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<LogisticsTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Bar dataKey="incoming" name="Incoming" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="outgoing" name="Outgoing" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Alerts + Recent Activities ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* System Alerts — powered by user notifications */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h3 className="text-slate-800 font-semibold" style={{ fontSize: '15px' }}>System Alerts</h3>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 bg-orange-500 text-white rounded-full"
                  style={{ fontSize: '10px', fontWeight: 700 }}>{unreadCount}</span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="text-slate-400 hover:text-orange-500 transition-colors"
                style={{ fontSize: '11px' }}
              >
                Mark all read
              </button>
            )}
          </div>
          <SystemAlertsPanel />
        </div>

        {/* Recent Activities */}
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-slate-800 font-semibold" style={{ fontSize: '15px' }}>Recent Activities</h3>
            <span className="text-slate-400" style={{ fontSize: '12px' }}>Last 15 records across all modules</span>
          </div>

          {activities.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <Clock className="w-8 h-8 text-slate-200" />
              <p className="text-slate-300" style={{ fontSize: '13px' }}>No recent activities</p>
            </div>
          ) : (
            <div className="space-y-0">
              {activities.map((act, i) => (
                <div key={`${act.type}-${act.id}-${i}`}
                  className="flex items-center gap-3 py-2.5 border-b border-slate-50 last:border-0">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className="text-slate-400 bg-slate-100 px-2 py-0.5 rounded whitespace-nowrap"
                        style={{ fontSize: '11px', fontWeight: 500 }}>{act.type}</span>
                      <span className="text-slate-700 font-medium truncate" style={{ fontSize: '13px' }}>{act.ref}</span>
                    </div>
                    <p className="text-slate-500 truncate" style={{ fontSize: '12px' }}>{act.description}</p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <StatusBadge status={act.status} variant="sm" />
                    <span className="text-slate-400 hidden sm:block whitespace-nowrap" style={{ fontSize: '11px' }}>{act.time}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
