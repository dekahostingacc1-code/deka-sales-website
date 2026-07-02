import { useNavigate } from 'react-router';
import { PackageSearch, Truck, ArrowRight } from 'lucide-react';

export function Logistics() {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] gap-8">
      <div className="text-center">
        <h2 className="text-slate-800" style={{ fontSize: '28px', fontWeight: 700 }}>Logistics</h2>
        <p className="text-slate-400 mt-1.5" style={{ fontSize: '15px' }}>Select a section to continue</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-2xl">
        <button
          onClick={() => navigate('/logistics/incoming')}
          className="flex flex-col items-start gap-6 bg-white border border-slate-200 rounded-2xl p-10 shadow-sm hover:border-indigo-400 hover:shadow-lg hover:scale-[1.02] transition-all duration-200 group text-left"
        >
          <div className="w-20 h-20 bg-indigo-100 rounded-2xl flex items-center justify-center group-hover:bg-indigo-200 transition-colors">
            <PackageSearch className="w-10 h-10 text-indigo-600" />
          </div>
          <div className="flex-1">
            <p className="text-slate-800" style={{ fontSize: '20px', fontWeight: 700 }}>Logistics Incoming</p>
            <p className="text-slate-400 mt-1" style={{ fontSize: '14px' }}>Track orders, deliveries, and inbound stock transfers</p>
          </div>
          <div className="flex items-center gap-1.5 text-indigo-500 group-hover:text-indigo-700 transition-colors" style={{ fontSize: '13px', fontWeight: 600 }}>
            Open <ArrowRight className="w-4 h-4" />
          </div>
        </button>

        <button
          onClick={() => navigate('/logistics/outgoing')}
          className="flex flex-col items-start gap-6 bg-white border border-slate-200 rounded-2xl p-10 shadow-sm hover:border-amber-400 hover:shadow-lg hover:scale-[1.02] transition-all duration-200 group text-left"
        >
          <div className="w-20 h-20 bg-amber-100 rounded-2xl flex items-center justify-center group-hover:bg-amber-200 transition-colors">
            <Truck className="w-10 h-10 text-amber-600" />
          </div>
          <div className="flex-1">
            <p className="text-slate-800" style={{ fontSize: '20px', fontWeight: 700 }}>Logistics Outgoing</p>
            <p className="text-slate-400 mt-1" style={{ fontSize: '14px' }}>Manage shipments, dispatches, and outbound deliveries</p>
          </div>
          <div className="flex items-center gap-1.5 text-amber-500 group-hover:text-amber-700 transition-colors" style={{ fontSize: '13px', fontWeight: 600 }}>
            Open <ArrowRight className="w-4 h-4" />
          </div>
        </button>
      </div>
    </div>
  );
}
