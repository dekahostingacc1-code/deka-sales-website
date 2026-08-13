import { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useLocation, useNavigate, Link } from 'react-router';
import {
  LayoutDashboard, BookOpen, ClipboardList, Wallet, Truck,
  Menu, X, Bell, ChevronDown, LogOut, Factory, User, ShieldCheck, Users, Inbox, Warehouse, Hash, Building2, FolderKanban, History,
  CheckCheck,
} from 'lucide-react';
import { logout } from '../services/authService';
import { connectSocket, disconnectSocket } from '../services/chatService';
import { fetchMyBranches } from '../services/apiService';
import { BranchSelector } from './BranchSelector';
import { BranchDesignationSelector } from './BranchDesignationSelector';
import { ChatWidget } from './ChatWidget';
import { NotificationProvider, useNotifications } from '../services/notificationContext';

function getUser() {
  try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; }
}

// ── Notification Bell ─────────────────────────────────────────────────────────

const CATEGORY_DOT = {
  approval:     'bg-orange-400',
  shipment:     'bg-sky-400',
  disbursement: 'bg-pink-400',
  request:      'bg-purple-400',
};

function formatRelative(ts) {
  const diff = Date.now() - new Date(ts).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function NotificationBell() {
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const recent = notifications.slice(0, 5);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-colors"
      >
        <Bell style={{ width: '18px', height: '18px', color: '#475569' }} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-orange-500 text-white rounded-full flex items-center justify-center"
            style={{ fontSize: '10px', fontWeight: 700, lineHeight: 1 }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <span className="text-slate-800 font-semibold" style={{ fontSize: '14px' }}>Notifications</span>
            {unreadCount > 0 && (
              <button
                onClick={() => { markAllRead(); }}
                className="flex items-center gap-1 text-orange-500 hover:text-orange-600 transition-colors"
                style={{ fontSize: '12px' }}
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-50">
            {recent.length === 0 ? (
              <p className="px-4 py-6 text-center text-slate-300" style={{ fontSize: '13px' }}>No notifications yet</p>
            ) : recent.map((n) => (
              <button
                key={n.id}
                onClick={() => markRead(n.id)}
                className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-3 ${!n.is_read ? 'bg-orange-50/50' : ''}`}
              >
                <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${!n.is_read ? (CATEGORY_DOT[n.category] || 'bg-slate-400') : 'bg-transparent'}`} />
                <div className="flex-1 min-w-0">
                  <p className={`truncate ${!n.is_read ? 'text-slate-800 font-medium' : 'text-slate-600'}`}
                    style={{ fontSize: '13px' }}>{n.title}</p>
                  <p className="text-slate-400 line-clamp-2" style={{ fontSize: '12px', lineHeight: '1.4' }}>{n.message}</p>
                  <p className="text-slate-300 mt-0.5" style={{ fontSize: '11px' }}>{formatRelative(n.created_at)}</p>
                </div>
              </button>
            ))}
          </div>

          {/* Footer */}
          {notifications.length > 5 && (
            <div className="px-4 py-2.5 border-t border-slate-100 text-center">
              <Link
                to="/"
                onClick={() => setOpen(false)}
                className="text-orange-500 hover:text-orange-600 transition-colors"
                style={{ fontSize: '12px', fontWeight: 500 }}
              >
                View all on Dashboard
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function buildNavGroups(isAdmin, isAccounting) {
  const groups = [
    {
      label: 'Overview',
      items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true }],
    },
    {
      label: 'Operations',
      items: [
        { to: '/material-request', label: 'Material Request', icon: ClipboardList },
        { to: '/project-overview', label: 'Project Overview', icon: FolderKanban },
        { to: '/logistics', label: 'Logistics', icon: Truck },
        { to: '/channels', label: 'Channels', icon: Hash },
      ],
    },
    {
      label: 'Finance',
      // Admin and accounting: entry point is Accounting (hub with FinanceNav tabs).
      // Staff: direct link to Disbursement Fund only (unchanged).
      items: (isAdmin || isAccounting)
        ? [{ to: '/accounting', label: 'Accounting', icon: BookOpen }]
        : [{ to: '/disbursement', label: 'Disbursement Fund', icon: Wallet }],
    },
  ];

  if (isAdmin || isAccounting) {
    groups.push({
      label: 'Admin',
      items: [
        { to: '/admin/incoming-requests', label: 'Incoming Requests', icon: Inbox },
        { to: '/admin/users', label: 'Account Management', icon: Users },
        // Admin only — accounting shouldn't have Edit Approvals at all,
        // not even read-only (unlike the other 4 items in this group).
        ...(isAdmin ? [{ to: '/admin/approvals', label: 'Edit Approvals', icon: ShieldCheck }] : []),
        { to: '/admin/warehouse', label: 'Warehouse Stock', icon: Warehouse },
        { to: '/admin/projects', label: 'Project Management', icon: FolderKanban },
      ],
    });
  }

  // History section — visible to admin and accounting only, always last
  if (isAdmin || isAccounting) {
    groups.push({
      label: 'History',
      items: [
        { to: '/all-history', label: 'All History', icon: History },
      ],
    });
  }

  return groups;
}

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Reconnect socket on mount (covers page reload / new tab with existing token).
  // connectSocket() is a no-op when the socket is already connected, so this
  // does not create duplicate connections after a fresh login.
  useEffect(() => { connectSocket(); }, []);

  const currentUser = getUser();
  const isAdmin = currentUser.role === 'admin';
  const isAccounting = currentUser.role === 'accounting';
  const initials = currentUser.username?.slice(0, 2).toUpperCase() || 'AU';
  const navGroups = buildNavGroups(isAdmin, isAccounting);

  // Staff-only: always fetch branch name from the backend on mount.
  // Do NOT seed from localStorage — active_branch_name / active_branch_id in localStorage
  // are written by the admin BranchSelector and may be stale from a previous admin session.
  // Reading them would show the wrong branch name to staff before we can correct it.
  // Admin branch name is handled by BranchSelector instead.
  const [staffBranchName, setStaffBranchName] = useState('');
  const [needsBranchSelection, setNeedsBranchSelection] = useState(false);
  useEffect(() => {
    if (isAdmin) return;
    // Always fetch — never skip based on a cached localStorage value.
    fetchMyBranches()
      .then(branches => {
        if (branches.length > 1) {
          // Multi-branch: no auto-pick here - BranchDesignationSelector owns
          // resolving/persisting the actual selection (it does its own,
          // stricter check: only restore a saved value if it's still valid).
          // This effect only needs to know a picker is required.
          setNeedsBranchSelection(true);
          return;
        }
        const first = branches[0];
        if (first) {
          const name = first.branch_name;
          const id   = first.branch_id ?? first.id;
          setStaffBranchName(name);
          localStorage.setItem('active_branch_name', name);
          if (id) localStorage.setItem('active_branch_id', String(id));
        }
      })
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pageTitles = {
    '/': 'Dashboard',
    '/accounting': 'Accounting',
    '/logistics': 'Logistics',
    '/logistics/incoming': 'Logistics (Incoming)',
    '/logistics/outgoing': 'Logistics (Outgoing)',
    '/material-request': 'Material Request',
    '/disbursement': 'Disbursement Fund',
    '/billing': 'Billing',
    '/profile': 'My Profile',
    '/admin/approvals': 'Edit Approvals',
    '/admin/dashboard': 'Admin Dashboard',
    '/admin/users': 'Account Management',
    '/admin/incoming-requests': 'Incoming Requests',
    '/admin/warehouse': 'Warehouse Stock (Admin)',
    '/channels': 'Channels',
    '/project-overview': 'Project Overview',
    '/admin/projects': 'Project Management',
    '/all-history': 'All History',
  };
  const pageTitle = pageTitles[location.pathname] || 'Dashboard';
  const activeBranchName = localStorage.getItem('active_branch_name');

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    // Disconnect the socket before clearing the token so the server can
    // attribute the disconnect to this user session during cleanup.
    disconnectSocket();
    await logout();
    localStorage.removeItem('active_branch_id');
    localStorage.removeItem('active_branch_name');
    navigate('/login');
  };

  return (
    <NotificationProvider>
    <div className="flex h-screen bg-slate-50 overflow-hidden">

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-20 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-30 w-64 bg-slate-900 flex flex-col transform transition-transform duration-300 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:relative lg:translate-x-0`}>

        {/* Logo */}
        <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-700/60">
          <div className="w-9 h-9 bg-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Factory className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-white" style={{ fontSize: '15px', fontWeight: 600, lineHeight: '1.2' }}>Deka Sales</div>
            <div className="text-slate-400" style={{ fontSize: '11px', lineHeight: '1.2' }}>Sales Management</div>
          </div>
          <button className="ml-auto lg:hidden text-slate-400 hover:text-white" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="sidebar-nav flex-1 overflow-y-auto py-4 px-3">
          {navGroups.map((group) => (
            <div key={group.label} className="mb-5">
              <p className="px-3 mb-2 text-slate-500 uppercase" style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.08em' }}>
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.exact}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${isActive ? 'bg-orange-500 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <item.icon className={`flex-shrink-0 ${isActive ? 'text-white' : ''}`} style={{ width: '18px', height: '18px' }} />
                          <span style={{ fontSize: '14px', fontWeight: 500 }}>{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        {/* Sidebar user */}
        <div className="border-t border-slate-700/60 p-4">
          <Link
            to="/profile"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-slate-800 cursor-pointer transition-colors"
          >
            <div className="w-8 h-8 bg-orange-500/20 rounded-full flex items-center justify-center flex-shrink-0">
              <User className="w-4 h-4 text-orange-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white truncate" style={{ fontSize: '13px', fontWeight: 500 }}>
                {currentUser.username || 'User'}
              </p>
              <p className="text-slate-400 truncate" style={{ fontSize: '11px' }}>
                {currentUser.email || ''}
              </p>
            </div>
            {isAdmin && (
              <span className="px-1.5 py-0.5 bg-orange-500/20 text-orange-400 rounded text-xs font-medium">Admin</span>
            )}
          </Link>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top header */}
        <header className="bg-white border-b border-slate-200 px-4 lg:px-6 py-3.5 flex items-center gap-4 flex-shrink-0">
          <button className="lg:hidden text-slate-500 hover:text-slate-700" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex-1 min-w-0">
            <h1 className="text-slate-800 truncate text-base sm:text-lg font-semibold">{pageTitle}</h1>
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-slate-400" style={{ fontSize: '12px' }}>
                {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
              {(isAdmin ? activeBranchName : staffBranchName) && (
                <>
                  <span className="text-slate-200">·</span>
                  <p className="text-orange-500" style={{ fontSize: '12px', fontWeight: 500 }}>
                    {isAdmin ? activeBranchName : staffBranchName}
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Branch display — admin gets the selector dropdown; multi-branch
                staff/accounting get the new designation selector; single-branch
                staff/accounting get a read-only pill. */}
            {isAdmin
              ? <BranchSelector isAdmin={isAdmin} />
              : needsBranchSelection
                ? <BranchDesignationSelector />
                : staffBranchName
                  ? (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 border border-slate-200 text-slate-500 rounded-lg min-w-0">
                        <Building2 className="flex-shrink-0" style={{ width: '13px', height: '13px' }} />
                        {/* Read-only (no dropdown to fall back on, unlike the admin selector below),
                            so truncate with an ellipsis rather than hiding outright — some information
                            beats none when there's no interactive way to reveal the rest on mobile. */}
                        <span className="truncate max-w-[90px] sm:max-w-none" style={{ fontSize: '12px', fontWeight: 500 }}>Branch: {staffBranchName}</span>
                      </div>
                    )
                  : null
            }

            <NotificationBell />

            <div className="relative">
              <button
                className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
              >
                <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center">
                  <span className="text-white" style={{ fontSize: '13px', fontWeight: 600 }}>{initials}</span>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-500 hidden sm:block" />
              </button>

              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                  <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-lg border border-slate-200 py-1 z-50">
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-slate-800" style={{ fontSize: '13px', fontWeight: 500 }}>{currentUser.username}</p>
                      <p className="text-slate-400 truncate" style={{ fontSize: '11px' }}>{currentUser.email}</p>
                      <span className="inline-block mt-1 px-2 py-0.5 bg-orange-100 text-orange-600 rounded-full" style={{ fontSize: '11px', fontWeight: 500 }}>
                        {currentUser.role}
                      </span>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-slate-700 hover:bg-slate-50 transition-colors"
                      style={{ fontSize: '14px' }}
                    >
                      <User className="w-4 h-4" /> Profile & Settings
                    </Link>
                    {(isAdmin || isAccounting) && (
                      <Link
                        to="/admin/approvals"
                        onClick={() => setUserMenuOpen(false)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-slate-700 hover:bg-slate-50 transition-colors"
                        style={{ fontSize: '14px' }}
                      >
                        <ShieldCheck className="w-4 h-4" /> Edit Approvals
                      </Link>
                    )}
                    <div className="border-t border-slate-100 my-1" />
                    <button
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-red-600 hover:bg-red-50 transition-colors"
                      style={{ fontSize: '14px' }}
                    >
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Current branch banner — admin reads from localStorage (BranchSelector); staff reads from API-confirmed state */}
        {(isAdmin ? activeBranchName : staffBranchName) && (
          <div className="bg-white border-b border-slate-200 px-4 lg:px-6 py-2 flex-shrink-0">
            <p className="text-slate-700 text-base font-semibold">
              Current Branch:{' '}
              <span className="text-orange-600">{isAdmin ? activeBranchName : staffBranchName}</span>
            </p>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>

      {/* Floating chat widget — fixed-positioned, does not affect page layout */}
      <ChatWidget />
    </div>
    </NotificationProvider>
  );
}
