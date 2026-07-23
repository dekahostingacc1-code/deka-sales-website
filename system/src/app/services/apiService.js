/**
 * apiService.js — Deka Sales
 * Shared API utility for all frontend calls.
 */

import { ensureCsrfToken } from './csrfService';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(endpoint, { skipCsrf, ...options } = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Non-GET requests need the CSRF header (see csrfProtection.js on the backend).
  if (method !== 'GET' && !skipCsrf) {
    headers['X-CSRF-Token'] = await ensureCsrfToken();
  }

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    credentials: 'include', // send the httpOnly auth cookie on cross-origin requests
    ...options,
    headers, // placed after ...options so it isn't clobbered by a raw options.headers
  });

  const data = await res.json().catch(() => ({}));

  if (res.status === 401) {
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
export const fetchMyBranches   = () => request('/my-branches');
export const fetchAllBranches  = () => request('/all-branches');
export const fetchBranchUsers  = (branchId) => request(`/branch-users?branch_id=${branchId}`);

// ── Dashboard ─────────────────────────────────────────────────────────────────
export const fetchDashboardSummary    = () => request(`/dashboard/summary${branchParam()}`);
// branchId: undefined → use localStorage branch (staff default); null → all branches; number → specific branch
export const fetchDashboardRevenue = (range = '1m', branchId) => {
  let qs = `?range=${range}`;
  if (branchId !== undefined) { if (branchId != null) qs += `&branch_id=${branchId}`; }
  else { const bp = localStorage.getItem('active_branch_id'); if (bp) qs += `&branch_id=${bp}`; }
  return request(`/dashboard/revenue${qs}`);
};
export const fetchDashboardLogistics = (range = '1m', branchId) => {
  let qs = `?range=${range}`;
  if (branchId !== undefined) { if (branchId != null) qs += `&branch_id=${branchId}`; }
  else { const bp = localStorage.getItem('active_branch_id'); if (bp) qs += `&branch_id=${bp}`; }
  return request(`/dashboard/logistics${qs}`);
};
export const fetchDashboardAlerts     = () => request('/dashboard/alerts');
export const fetchDashboardActivities = () => request(`/dashboard/recent-activities${branchParam()}`);

// ── Material Requests ─────────────────────────────────────────────────────────
export const fetchMaterialRequests  = () => request(`/material-requests${branchParam()}`);
export const createMaterialRequest  = (body) => request(`/material-requests${branchParam()}`, { method: 'POST', body: JSON.stringify(body) });
export const updateMaterialRequest  = (id, body) => request(`/material-requests/${id}`, { method: 'PUT', body: JSON.stringify(body) });
export const transferStock          = (body) => request('/stocks/transfer', { method: 'POST', body: JSON.stringify(body) });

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
export const fetchShipment   = (id) => request(`/shipments/${id}`);
// view-scoped helpers — use these in Logistics pages to avoid cross-branch visibility
function shipViewParam(view) {
  const bp = branchParam();
  return bp ? `${bp}&view=${view}` : `?view=${view}`;
}
export const fetchOutgoingShipments = () => request(`/shipments${shipViewParam('outgoing')}`);
export const fetchIncomingShipments = () => request(`/shipments${shipViewParam('incoming')}`);
export const createShipment  = (body) => request(`/shipments${branchParam()}`, { method: 'POST', body: JSON.stringify(body) });
export const updateShipment  = (id, body) => request(`/shipments/${id}`, { method: 'PUT', body: JSON.stringify(body) });
export const shipShipment    = (id, body) => request(`/shipments/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ── Disbursements ─────────────────────────────────────────────────────────────
export const fetchDisbursements  = () => request(`/disbursements${branchParam()}`);
export const createDisbursement  = (body) => request(`/disbursements${branchParam()}`, { method: 'POST', body: JSON.stringify(body) });
export const updateDisbursement  = (id, body) => request(`/disbursements/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ── Transactions ──────────────────────────────────────────────────────────────
export const fetchTransactions  = () => request(`/transactions${branchParam()}`);
export const createTransaction  = (body) => request(`/transactions${branchParam()}`, { method: 'POST', body: JSON.stringify(body) });
export const updateTransaction  = (id, body) => request(`/transactions/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ── Invoices ──────────────────────────────────────────────────────────────────
export const fetchInvoices  = () => request(`/invoices${branchParam()}`);
export const createInvoice  = (body) => request(`/invoices${branchParam()}`, { method: 'POST', body: JSON.stringify(body) });
export const updateInvoice  = (id, body) => request(`/invoices/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ── Stocks (Warehouse) ────────────────────────────────────────────────────────
export const fetchStocks         = () => request(`/stocks${branchParam()}`);
export const fetchAllStocks      = () => request('/stocks');
export const fetchStocksByBranch = (branchId) => request(`/stocks?branch_id=${branchId}`);
export const createStock         = (body) => request(`/stocks${branchParam()}`, { method: 'POST', body: JSON.stringify(body) });
export const updateStock         = (id, body) => request(`/stocks/${id}${branchParam()}`, { method: 'PUT', body: JSON.stringify(body) });
export const deleteStock         = (id) => request(`/stocks/${id}`, { method: 'DELETE' });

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

// ── Chat (REST layer — complements Socket.IO in chatService.js) ───────────────
// fetchConversations    — load conversation list on mount (before socket delivers live updates)
// startConversation     — create or retrieve a conversation with a specific user
// fetchMessages         — load message history for a conversation; supports cursor pagination
//                         params: { limit?: number, before?: number (message id) }
// sendMessageREST       — REST fallback for sending a message when WebSocket is unavailable
// markConversationRead  — mark all unread messages in a conversation as read (REST fallback)
export const fetchConversations   = () => request('/chat/conversations');
export const startConversation    = (recipient_id) => request('/chat/conversations', { method: 'POST', body: JSON.stringify({ recipient_id }) });
export const fetchMessages        = (conversationId, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request(`/chat/conversations/${conversationId}/messages${qs ? `?${qs}` : ''}`);
};
export const sendMessageREST      = (conversationId, content) => request(`/chat/conversations/${conversationId}/messages`, { method: 'POST', body: JSON.stringify({ content }) });
export const markConversationRead = (conversationId) => request(`/chat/conversations/${conversationId}/read`, { method: 'PATCH' });
export const fetchChatUsers       = () => request('/chat/users');

// ── Channels ──────────────────────────────────────────────────────────────────
export const fetchChannels            = () => request('/channels');
export const fetchDiscussions         = (channelId) => request(`/channels/${channelId}/discussions`);
export const createDiscussion         = (channelId, title) => request(`/channels/${channelId}/discussions`, { method: 'POST', body: JSON.stringify({ title }) });
export const fetchDiscussionMessages  = (channelId, discussionId) => request(`/channels/${channelId}/discussions/${discussionId}/messages`);
export const postDiscussionMessage    = (channelId, discussionId, content) => request(`/channels/${channelId}/discussions/${discussionId}/messages`, { method: 'POST', body: JSON.stringify({ content }) });
export const fetchDiscussionReaders   = (channelId, discussionId) => request(`/channels/${channelId}/discussions/${discussionId}/readers`);
export const markDiscussionReadREST   = (channelId, discussionId, lastMessageId) => request(`/channels/${channelId}/discussions/${discussionId}/read`, { method: 'POST', body: JSON.stringify({ last_message_id: lastMessageId }) });
export const deleteDiscussion         = (channelId, discussionId) => request(`/channels/${channelId}/discussions/${discussionId}`, { method: 'DELETE' });

// ── Projects ──────────────────────────────────────────────────────────────────
export const fetchProjects  = () => request('/projects');
export const createProject  = (body) => request('/projects', { method: 'POST', body: JSON.stringify(body) });
export const updateProject  = (id, body) => request(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(body) });
export const deleteProject  = (id) => request(`/projects/${id}`, { method: 'DELETE' });

// ── Audit Logs (admin + accounting only) ─────────────────────────────────────
export const fetchAuditLogs = (params = {}) => {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== ''))
  ).toString();
  return request(`/audit-logs${qs ? `?${qs}` : ''}`);
};

// ── Notifications ─────────────────────────────────────────────────────────────
export const fetchNotifications       = (limit) => request(`/notifications${limit ? `?limit=${limit}` : ''}`);
export const markAllNotificationsRead = ()       => request('/notifications/read',     { method: 'PATCH' });
export const markNotificationRead     = (id)     => request(`/notifications/${id}/read`, { method: 'PATCH' });
