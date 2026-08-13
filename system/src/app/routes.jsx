import { createBrowserRouter, Navigate } from 'react-router';
import { Login } from './pages/Login';
import { UserManagement } from './pages/UserManagement';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Accounting } from './pages/Accounting';
import { Logistics } from './pages/Logistics';
import { LogisticsIncoming } from './pages/LogisticsIncoming';
import { MaterialRequest } from './pages/MaterialRequest';
import { DisbursementFund } from './pages/DisbursementFund';
import { LogisticsOutgoing } from './pages/LogisticsOutgoing';
import { Billing } from './pages/Billing';
import { Profile } from './pages/Profile';
import { AdminApprovals } from './pages/AdminApprovals';
import { AdminDashboard } from './pages/AdminDashboard';
import { IncomingRequest } from './pages/IncomingRequest';
import { WarehouseStockAdmin } from './pages/WarehouseStockAdmin';
import { Channels } from './pages/Channels';
import { ProjectOverview } from './pages/ProjectOverview';
import { ProjectOverviewAdmin } from './pages/ProjectOverviewAdmin';
import { AllHistory } from './pages/AllHistory';

function getUser() {
  try { return JSON.parse(localStorage.getItem('user') || 'null'); }
  catch { return null; }
}

// The JWT lives in an httpOnly cookie now — JS can't check it directly, so `user`
// in localStorage only reflects the last known login state. The cookie is the
// real gate: any API call with a missing/expired cookie 401s and the interceptor
// in apiService.js clears `user` and redirects to /login.
function RequireAuth({ children }) {
  const user = getUser();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function RequireAdmin({ children }) {
  const user = getUser();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin' && user.role !== 'accounting') return <Navigate to="/" replace />;
  return children;
}

// Strictly admin — unlike RequireAdmin above (which also allows accounting),
// this is for the one page accounting should not have at all: Edit Approvals.
function RequireAdminOnly({ children }) {
  const user = getUser();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

// Allows admin AND accounting role — used for finance pages accessible to both.
function RequireFinanceAccess({ children }) {
  const user = getUser();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin' && user.role !== 'accounting') return <Navigate to="/" replace />;
  return children;
}

export const router = createBrowserRouter([
  { path: '/login', Component: Login },

  {
    path: '/',
    element: <RequireAuth><Layout /></RequireAuth>,
    children: [
      { index: true, Component: Dashboard },
      { path: 'accounting', element: <RequireFinanceAccess><Accounting /></RequireFinanceAccess> },
      { path: 'logistics', Component: Logistics },
      { path: 'logistics/incoming', Component: LogisticsIncoming },
      { path: 'logistics/outgoing', Component: LogisticsOutgoing },
      { path: 'material-request', Component: MaterialRequest },
      { path: 'disbursement', Component: DisbursementFund },
      { path: 'billing', element: <RequireFinanceAccess><Billing /></RequireFinanceAccess> },
      { path: 'profile', Component: Profile },
      { path: 'admin/approvals', element: <RequireAdminOnly><AdminApprovals /></RequireAdminOnly> },
      { path: 'admin/dashboard', element: <RequireAdmin><AdminDashboard /></RequireAdmin> },
      { path: 'admin/users', element: <RequireAdmin><UserManagement /></RequireAdmin> },
      { path: 'admin/incoming-requests', element: <RequireAdmin><IncomingRequest /></RequireAdmin> },
      { path: 'admin/warehouse', element: <RequireAdmin><WarehouseStockAdmin /></RequireAdmin> },
      { path: 'admin/projects', element: <RequireAdmin><ProjectOverviewAdmin /></RequireAdmin> },
      { path: 'project-overview', Component: ProjectOverview },
      { path: 'channels', Component: Channels },
      { path: 'all-history', element: <RequireFinanceAccess><AllHistory /></RequireFinanceAccess> },
    ],
  },

  { path: '*', element: <Navigate to="/login" replace /> },
]);
