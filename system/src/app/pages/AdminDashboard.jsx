import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router';
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  DollarSign, PackageSearch, Truck, ClipboardList, Wallet, Receipt,
  ShieldCheck, Users, Building2, AlertTriangle, CheckCircle2, Clock,
  ArrowRight, ChevronDown, RefreshCw, TrendingUp,
} from 'lucide-react';
import {
  fetchDashboardSummary,
  fetchDashboardRevenue,
  fetchDashboardLogistics,
  fetchDashboardAlerts,
  fetchDashboardActivities,
  fetchEditRequests,
  fetchAllBranches,
} from '../services/apiService';
import { StatusBadge } from '../components/StatusBadge';

// ── Helpers ───────────────────────────────────────────────────────────────────

const formatCurrency = (v) => {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000)     return `${(v / 1_000).toFixed(0)}K`;
  return v?.toString() || '0';
};
const formatPhp = (v) => `Php ${Number(v || 0).toLocaleString('en-PH')}`;

const RANGES = [
  { value: '1d', label: '1 Day' },
  { value: '1w', label: '1 Week' },
  { value: '1m', label: '1 Month' },
  { value: '3m', label: '3 Months' },
  { value: '6m', label: '6 Months' },
  { value: '1y', label: '1 Year' },
];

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

function RangeSelector({ value, onChange, loading }) {
  const [open, setOpen] = useState(false);
  const current = RANGES.find(r => r.value === value) || RANGES[2];
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        disabled={loading}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50"
        style={{ fontSize: '12px', fontWeight: 500, color: '#475569' }}
      >
        {loading ? <RefreshCw className="w-3 h-3 animate-spin" /> : current.label}
        <ChevronDown className="w-3 h-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 w-32 bg-white rounded-xl shadow-lg border border-slate-200 py-1 z-20">
            {RANGES.map(r => (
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

// ── Admin Dashboard ───────────────────────────────────────────────────────────

export function AdminDashboard() {
  const [summary,      setSummary]      = useState(null);
  const [alerts,       setAlerts]       = useState([]);
  const [activities,   setActivities]   = useState([]);
  const [pendingReqs,  setPendingReqs]  = useState([]);
  const [branches,     setBranches]     = useState([]);
  const [loadingInit,  setLoadingInit]  = useState(true);

  const [revenueRange,   setRevenueRange]   = useState('1m');
  const [logisticsRange, setLogisticsRange] = useState('1m');
  const [revenueData,    setRevenueData]    = useState([]);
  const [logisticsData,  setLogisticsData]  = useState([]);
  const [loadingRevenue,   setLoadingRevenue]   = useState(false);
  const [loadingLogistics, setLoadingLogistics] = useState(false);

  // Initial load
  useEffect(() => {
    Promise.allSettled([
      fetchDashboardSummary(),
      fetchDashboardAlerts(),
      fetchDashboardActivities(),
      fetchEditRequests(),
      fetchAllBranches(),
    ]).then(([s, a, ac, req, br]) => {
      if (s.status   === 'fulfilled') setSummary(s.value);
      if (a.status   === 'fulfilled') setAlerts(a.value);
      if (ac.status  === 'fulfilled') setActivities(ac.value);
      if (req.status === 'fulfilled') setPendingReqs(req.value.filter(r => r.status === 'pending'));
      if (br.status  === 'fulfilled') setBranches(br.value);
      setLoadingInit(false);
    });
  }, []);

  const loadRevenue = useCallback((range) => {
    setLoadingRevenue(true);
    fetchDashboardRevenue(range)
      .then(setRevenueData)
      .catch(() => {})
      .finally(() => setLoadingRevenue(false));
  }, []);
  useEffect(() => { loadRevenue(revenueRange); }, [revenueRange, loadRevenue]);

  const loadLogistics = useCallback((range) => {
    setLoadingLogistics(true);
    fetchDashboardLogistics(range)
      .then(data => setLogisticsData(data.summary || []))
      .catch(() => {})
      .finally(() => setLoadingLogistics(false));
  }, []);
  useEffect(() => { loadLogistics(logisticsRange); }, [logisticsRange, loadLogistics]);

  const counts = summary?.moduleCounts || {};

  if (loadingInit) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
      </div>
    );
  }

  const net = Number(counts.total_income || 0) - Number(counts.total_expense || 0);

  return (
    <div className="space-y-6">

      {/* ── Admin identity banner ─────────────────────────────────────────── */}
      <div className="bg-slate-900 rounded-xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="w-4 h-4 text-orange-400" />
            <span className="text-orange-400 font-semibold" style={{ fontSize: '12px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Admin View — All Branches
            </span>
          </div>
          <p className="text-white font-semibold" style={{ fontSize: '18px' }}>
            Operations Overview
          </p>
          <p className="text-slate-400" style={{ fontSize: '12px' }}>
            Full visibility across {branches.length} branch{branches.length !== 1 ? 'es' : ''} · All transaction data
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {branches.map(b => (
            <span key={b.id} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg" style={{ fontSize: '12px' }}>
              <Building2 className="w-3 h-3" /> {b.branch_name}
            </span>
          ))}
        </div>
      </div>

      {/* ── Pending approvals alert ───────────────────────────────────────── */}
      {pendingReqs.length > 0 && (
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

      {/* ── Financial summary ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Income',    value: formatPhp(counts.total_income),         color: 'text-blue-600',  bg: 'bg-blue-50',   icon: TrendingUp   },
          { label: 'Total Expense',   value: formatPhp(counts.total_expense),        color: 'text-orange-600',bg: 'bg-orange-50', icon: Receipt      },
          { label: 'Net Balance',     value: formatPhp(net),                         color: net >= 0 ? 'text-green-600' : 'text-red-500', bg: net >= 0 ? 'bg-green-50' : 'bg-red-50', icon: DollarSign },
          { label: 'Unpaid Invoices', value: formatPhp(counts.total_unpaid_invoices),color: 'text-rose-600',  bg: 'bg-rose-50',   icon: AlertTriangle },
        ].map(s => (
          <div key={s.label} className={`${s.bg} rounded-xl px-5 py-4 flex items-start gap-3`}>
            <div className={`w-9 h-9 bg-white rounded-lg flex items-center justify-center flex-shrink-0`}>
              <s.icon className={`w-4 h-4 ${s.color}`} />
            </div>
            <div>
              <p className="text-slate-500" style={{ fontSize: '11px' }}>{s.label}</p>
              <p className={`${s.color} font-semibold truncate`} style={{ fontSize: '14px' }}>{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Quick nav to admin actions ────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { to: '/admin/approvals', icon: ShieldCheck, label: 'Edit Approvals',   sub: `${pendingReqs.length} pending`,       color: 'bg-amber-500'  },
          { to: '/admin/users',     icon: Users,       label: 'User Management',  sub: 'Manage accounts',                      color: 'bg-slate-700'  },
          { to: '/accounting',      icon: DollarSign,  label: 'Accounting',       sub: 'All branch financials',                color: 'bg-blue-500'   },
          { to: '/billing',         icon: Receipt,     label: 'Billing',          sub: 'Invoices & payments',                  color: 'bg-violet-500' },
        ].map(card => (
          <Link
            key={card.to}
            to={card.to}
            className="bg-white rounded-xl p-4 border border-slate-200 hover:shadow-md hover:border-slate-300 transition-all group"
          >
            <div className={`w-9 h-9 ${card.color} rounded-lg flex items-center justify-center mb-3`}>
              <card.icon style={{ width: '18px', height: '18px', color: 'white' }} />
            </div>
            <p className="text-slate-800 font-semibold" style={{ fontSize: '14px' }}>{card.label}</p>
            <p className="text-slate-400" style={{ fontSize: '11px', marginTop: '2px' }}>{card.sub}</p>
          </Link>
        ))}
      </div>

      {/* ── Charts ───────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* Revenue vs Expense — all branches */}
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-slate-800 font-semibold" style={{ fontSize: '15px' }}>Revenue vs Expense — All Branches</h3>
              <p className="text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>
                Combined data · {RANGES.find(r => r.value === revenueRange)?.label}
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
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={revenueData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGradA" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expGradA" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#f97316" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={formatCurrency} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#3b82f6" strokeWidth={2} fill="url(#revGradA)" />
                <Area type="monotone" dataKey="expense" name="Expense" stroke="#f97316" strokeWidth={2} fill="url(#expGradA)" />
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
            <RangeSelector value={logisticsRange} onChange={setLogisticsRange} loading={loadingLogistics} />
          </div>
          {loadingLogistics ? (
            <div className="flex items-center justify-center h-52">
              <span className="w-6 h-6 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
            </div>
          ) : logisticsData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-52 gap-2">
              <Truck className="w-8 h-8 text-slate-200" />
              <p className="text-slate-300" style={{ fontSize: '13px' }}>No logistics data</p>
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

      {/* ── Alerts + Recent Activities ────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-slate-800 font-semibold mb-4" style={{ fontSize: '15px' }}>System Alerts</h3>
          {alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 gap-2">
              <CheckCircle2 className="w-8 h-8 text-slate-200" />
              <p className="text-slate-300" style={{ fontSize: '13px' }}>No alerts</p>
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert, i) => (
                <Link key={i} to={alert.link || '#'}
                  className="flex items-start gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors group">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${alert.color}`}>
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <p className="text-slate-600 flex-1" style={{ fontSize: '13px' }}>{alert.message}</p>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 flex-shrink-0 mt-0.5 transition-colors" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-slate-800 font-semibold" style={{ fontSize: '15px' }}>Recent Activities — All Branches</h3>
            <span className="text-slate-400" style={{ fontSize: '12px' }}>Last 15 records</span>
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
