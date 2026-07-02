import { useNavigate } from 'react-router';
import { BookOpen, Wallet, Receipt, ArrowRight } from 'lucide-react';

const TABS = [
  { key: 'accounting',   label: 'Accounting',       sub: 'Transactions & records',      to: '/accounting',   icon: BookOpen, accent: 'orange'  },
  { key: 'disbursement', label: 'Disbursement Fund', sub: 'Fund requests & releases',    to: '/disbursement', icon: Wallet,   accent: 'emerald' },
  { key: 'billing',      label: 'Billing',           sub: 'Invoices & payment records',  to: '/billing',      icon: Receipt,  accent: 'violet'  },
];

const ACCENT = {
  orange:  { icon: 'bg-orange-100 text-orange-600',  hover: 'hover:border-orange-400',  arrow: 'group-hover:text-orange-500',  active: 'border-orange-400',  badge: 'bg-orange-100 text-orange-600'  },
  emerald: { icon: 'bg-emerald-100 text-emerald-600', hover: 'hover:border-emerald-400', arrow: 'group-hover:text-emerald-500', active: 'border-emerald-400', badge: 'bg-emerald-100 text-emerald-600' },
  violet:  { icon: 'bg-violet-100 text-violet-600',  hover: 'hover:border-violet-400',  arrow: 'group-hover:text-violet-500',  active: 'border-violet-400',  badge: 'bg-violet-100 text-violet-600'  },
};

function getUser() {
  try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; }
}

export function FinanceNav({ active }) {
  const navigate = useNavigate();
  const role = getUser().role;
  // Visible to admin AND accounting — staff see neither the nav nor these pages
  if (role !== 'admin' && role !== 'accounting') return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {TABS.map(({ key, label, sub, to, icon: Icon, accent }) => {
        const a = ACCENT[accent];
        const isActive = key === active;

        if (isActive) {
          return (
            <div key={key} className={`flex items-center gap-4 bg-white border-2 ${a.active} rounded-2xl px-6 py-5 shadow-sm`}>
              <div className={`w-12 h-12 ${a.icon} rounded-xl flex items-center justify-center flex-shrink-0`}>
                <Icon className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-slate-800" style={{ fontSize: '15px', fontWeight: 700 }}>{label}</p>
                <p className="text-slate-400" style={{ fontSize: '12px' }}>{sub}</p>
              </div>
              <span className={`px-2 py-0.5 ${a.badge} rounded-full flex-shrink-0`} style={{ fontSize: '11px', fontWeight: 600 }}>Active</span>
            </div>
          );
        }

        return (
          <button
            key={key}
            onClick={() => navigate(to)}
            className={`flex items-center gap-4 bg-white border border-slate-200 rounded-2xl px-6 py-5 shadow-sm ${a.hover} hover:shadow-md hover:scale-[1.02] transition-all duration-200 group text-left`}
          >
            <div className={`w-12 h-12 ${a.icon} rounded-xl flex items-center justify-center flex-shrink-0 group-hover:opacity-80 transition-opacity`}>
              <Icon className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-slate-800" style={{ fontSize: '15px', fontWeight: 700 }}>{label}</p>
              <p className="text-slate-400" style={{ fontSize: '12px' }}>{sub}</p>
            </div>
            <ArrowRight className={`w-4 h-4 text-slate-300 ${a.arrow} transition-colors flex-shrink-0`} />
          </button>
        );
      })}
    </div>
  );
}
