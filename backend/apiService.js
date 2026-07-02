/**
 * apiService.js — Deka Sales
 * Shared API utility for all frontend calls.
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('token');

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));

  if (res.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
  }

  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

// Branch context helper — appends ?branch_id=N if stored
function branchParam() {
  const bId = localStorage.getItem('active_branch_id');
  return bId ? `?branch_id=${bId}` : '';
}

// ── Profile ───────────────────────────────────────────────────────────────────
export const fetchProfile = () => request('/profile');
export const changePassword = (body) => request('/profile/change-password', { method: 'PUT', body: JSON.stringify(body) });

// ── Branches ──────────────────────────────────────────────────────────────────
export const fetchMyBranches = () => request('/my-branches');
export const fetchAllBranches = () => request('/all-branches');

// ── Dashboard ─────────────────────────────────────────────────────────────────
export const fetchDashboardSummary    = () => request(`/dashboard/summary${branchParam()}`);
export const fetchDashboardRevenue    = (range = '1m') => request(`/dashboard/revenue${branchParam() ? branchParam() + '&range=' + range : '?range=' + range}`);
export const fetchDashboardLogistics  = (range = '1m') => request(`/dashboard/logistics${branchParam() ? branchParam() + '&range=' + range : '?range=' + range}`);
export const fetchDashboardAlerts     = () => request('/dashboard/alerts');
export const fetchDashboardActivities = () => request(`/dashboard/recent-activities${branchParam()}`);

// ── Material Requests ─────────────────────────────────────────────────────────
export const fetchMaterialRequests  = () => request(`/material-requests${branchParam()}`);
export const createMaterialRequest  = (body) => request('/material-requests', { method: 'POST', body: JSON.stringify(body) });
export const updateMaterialRequest  = (id, body) => request(`/material-requests/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ── Orders ────────────────────────────────────────────────────────────────────
export const fetchOrders  = () => request(`/orders${branchParam()}`);
export const createOrder  = (body) => request('/orders', { method: 'POST', body: JSON.stringify(body) });
export const updateOrder  = (id, body) => request(`/orders/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ── Deliveries ────────────────────────────────────────────────────────────────
export const fetchDeliveries  = () => request(`/deliveries${branchParam()}`);
export const createDelivery   = (body) => request('/deliveries', { method: 'POST', body: JSON.stringify(body) });
export const updateDelivery   = (id, body) => request(`/deliveries/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ── Shipments ─────────────────────────────────────────────────────────────────
export const fetchShipments  = () => request(`/shipments${branchParam()}`);
export const createShipment  = (body) => request('/shipments', { method: 'POST', body: JSON.stringify(body) });
export const updateShipment  = (id, body) => request(`/shipments/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ── Disbursements ─────────────────────────────────────────────────────────────
export const fetchDisbursements  = () => request(`/disbursements${branchParam()}`);
export const createDisbursement  = (body) => request('/disbursements', { method: 'POST', body: JSON.stringify(body) });
export const updateDisbursement  = (id, body) => request(`/disbursements/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ── Transactions ──────────────────────────────────────────────────────────────
export const fetchTransactions  = () => request(`/transactions${branchParam()}`);
export const createTransaction  = (body) => request('/transactions', { method: 'POST', body: JSON.stringify(body) });
export const updateTransaction  = (id, body) => request(`/transactions/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ── Invoices ──────────────────────────────────────────────────────────────────
export const fetchInvoices  = () => request(`/invoices${branchParam()}`);
export const createInvoice  = (body) => request('/invoices', { method: 'POST', body: JSON.stringify(body) });
export const updateInvoice  = (id, body) => request(`/invoices/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ── Stocks ────────────────────────────────────────────────────────────────────
export const fetchStocks           = () => request('/stocks');
export const fetchStocksByBranch   = (branchKey) => request(`/stocks/branch/${branchKey}`);

// ── Edit Requests ─────────────────────────────────────────────────────────────
export const fetchEditRequests  = () => request('/edit-requests');
export const createEditRequest  = (body) => request('/edit-requests', { method: 'POST', body: JSON.stringify(body) });
export const reviewEditRequest  = (id, action) => request(`/edit-requests/${id}`, { method: 'PUT', body: JSON.stringify({ action }) });

// ── Logistics Status Log ──────────────────────────────────────────────────────
export const fetchStatusLog     = (table, id) => request(`/logistics-status-log/${table}/${id}`);
export const createStatusLog    = (body) => request('/logistics-status-log', { method: 'POST', body: JSON.stringify(body) });

// ── Incoming Requests (admin approval queue) ──────────────────────────────────
export const fetchIncomingRequests  = () => request('/incoming-requests');
export const reviewIncomingRequest  = (id, action, note) => request(`/incoming-requests/${id}`, { method: 'PUT', body: JSON.stringify({ action, note }) });
export const submitIncomingRequest  = (body) => request('/incoming-requests', { method: 'POST', body: JSON.stringify(body) });
