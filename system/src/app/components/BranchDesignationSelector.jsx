import { useState, useEffect } from 'react';
import { Building2, ChevronDown, Check } from 'lucide-react';
import { fetchMyBranches } from '../services/apiService';

export function BranchDesignationSelector() {
    const [branches, setBranches] = useState([]);
    const [activeBranch, setActiveBranch] = useState(null);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        fetchMyBranches().then(data => {
            setBranches(data);

            // No auto-default (unlike admin's BranchSelector) - only restore a 
            // previously saved selection if it's still one of this user's
            // assigned branches; otherwise stays unset until explicitly chosen.
            const savedId = localStorage.getItem('active_branch_id');
            const found = data.find(b => String(b.id) === savedId);
            if (found) setActiveBranch(found);
        }).catch(() => {});
    }, []);

    const selectBranch = (branch) => {
        setActiveBranch(branch);
        localStorage.setItem('active_branch_id', branch.id);
        localStorage.setItem('active_branch_name', branch.branch_name);
        setOpen(false);
        // Reload, matching admin's BranchSelector exactly (BranchSelector.jsx:43) —
        // confirmed via Test 2a that several fetch*() calls read active_branch_id
        // via branchParam() on mount only, so changing localStorage alone doesn't
        // refresh already-loaded list views; a reload is what forces the refetch.
        window.location.reload();
    };

        // Only relevant when the user actually has nore than one branch - 
        // single -branch non-admins are handled by Layout.jsx's existing static 
        // pill, admins by BranchSelector. Self-guarded here too, not just left to 
        // whatever renders this component.
        if (branches.length <= 1) return null;

        return (
            <div className="relative">
                <button
                  onClick={() => setOpen(!open)}
                  className={activeBranch
                    ? "flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 border border-orange-200 text-orange-700 rounded-lg hover:bg-orange-100 transition-colors"
                    : "flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-300 text-amber-700 rounded-lg hover:bg-amber-100 transition-colors"}
                >
                    <Building2 style={{ width: '13px', height: '13px' }} />
                    <span className="hidden sm:inline" style={{fontSize: '12px', fontWeight: 500}}>
                        {activeBranch ? activeBranch.branch_name : 'Select your branch'}
                    </span>
                    <ChevronDown style={{ width: '12px', height: '12px' }} />
                  </button>
                  {open && (
                    <>
                        <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                        <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-xl shadow-lg border border-slate-200 py-1 z-50">
                            <p className="px-3 pt-2 pb-1 text-slate-400 uppercase" style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.06em' }}>
                                {activeBranch ? 'Switch Branch' : 'Select Your Branch'}
                            </p>
                            {branches.map(b => (
                              <button
                                key={b.id}
                                onClick={() => selectBranch(b)}
                                className="w-full flex items-center justify-between px-3 py-2 hover:bg-slate-50 transition-colors"
                              >
                                <div className="text-left">
                                    <p className={activeBranch?.id === b.id ? 'text-orange-600 font-medium' : 'text-slate-700'} style={{ fontSize: '13px' }}>
                                      {b.branch_name}
                                    </p>
                                    {b.city && <p className="text-slate-400" style={{ fontSize: '11px' }}>{b.city}</p>}
                                </div>
                                {activeBranch?.id === b.id && <Check style={{ width: '14px', height: '14px', color: '#f97316' }} />}
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </div>
        );
}




