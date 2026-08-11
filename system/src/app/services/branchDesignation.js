// getBranchDesignation() - capture-once-at-modal-open helper for the 4
// newly-wired flows (material-requests, shipments, transactions,
// invoices). Mirrors LogisticsIncoming.jsx's existing modalBranch pattern
// (capture at open time, never re-read while the modal stays open), with
// one deliberate divergence: reads active_branch_id/active_branch_name
// from localStorage for non-admins too, not just admins — up-to-date now
// because Layout.jsx unconditionally resolves and writes these keys before any
// page's modal can open (single-branch: auto-written; multi-branch: written
// by BranchDesignationSelector once picked). A null branchId here means
// either that resolution hasn't finished yet or a multi-branch user hasn't
// picked - both correctly block submission rather than guessing
export function getBranchDesignation() {
    const id = localStorage.getItem('active_branch_id');
    const name = localStorage.getItem('active_branch_name');
    return {
        branchId: id ? Number(id) : null,
        branchName: name || null,
    };
}