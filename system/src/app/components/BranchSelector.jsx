import { useState, useEffect } from 'react';
import { Building2, ChevronDown, Check } from 'lucide-react';
import { fetchAllBranches } from '../services/apiService';

export function BranchSelector({ isAdmin }) {
  const [branches, setBranches] = useState([]);
  const [activeBranch, setActiveBranch] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // All users can see all branches; default to their own branch first
    fetchAllBranches().then(data => {
      setBranches(data);

      // Priority: 1) previously saved branch, 2) user's own branch, 3) first in list
      const savedId = localStorage.getItem('active_branch_id');
      let found = data.find(b => String(b.id) === savedId);

      if (!found) {
        try {
          const user = JSON.parse(localStorage.getItem('user') || '{}');
          if (user.branch_id) {
            found = data.find(b => String(b.id) === String(user.branch_id));
          }
        } catch {}
      }

      if (!found) found = data[0];

      if (found) {
        setActiveBranch(found);
        localStorage.setItem('active_branch_id', found.id);
        localStorage.setItem('active_branch_name', found.branch_name);
      }
    }).catch(() => {});
  }, []);

  const selectBranch = (branch) => {
    setActiveBranch(branch);
    localStorage.setItem('active_branch_id', branch.id);
    localStorage.setItem('active_branch_name', branch.branch_name);
    setOpen(false);
    window.location.reload();
  };

  if (!activeBranch) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 border border-orange-200 text-orange-700 rounded-lg hover:bg-orange-100 transition-colors"
      >
        <Building2 style={{ width: '13px', height: '13px' }} />
        {/* Hidden below sm: — unlike the staff read-only pill, this is a button that
            opens a dropdown listing every branch name in full, so hiding here doesn't
            lose the information, just the at-a-glance display of it on narrow screens. */}
        <span className="hidden sm:inline" style={{ fontSize: '12px', fontWeight: 500 }}>{activeBranch.branch_name}</span>
        {branches.length > 1 && <ChevronDown style={{ width: '12px', height: '12px' }} />}
      </button>
      {open && branches.length > 1 && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-xl shadow-lg border border-slate-200 py-1 z-50">
            <p className="px-3 pt-2 pb-1 text-slate-400 uppercase" style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.06em' }}>
              Switch Branch
            </p>
            {branches.map(b => (
              <button
                key={b.id}
                onClick={() => selectBranch(b)}
                className="w-full flex items-center justify-between px-3 py-2 hover:bg-slate-50 transition-colors"
              >
                <div className="text-left">
                  <p className={`${activeBranch.id === b.id ? 'text-orange-600 font-medium' : 'text-slate-700'}`} style={{ fontSize: '13px' }}>
                    {b.branch_name}
                  </p>
                  {b.city && <p className="text-slate-400" style={{ fontSize: '11px' }}>{b.city}</p>}
                </div>
                {activeBranch.id === b.id && <Check style={{ width: '14px', height: '14px', color: '#f97316' }} />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
