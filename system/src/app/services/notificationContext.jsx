/**
 * notificationContext.jsx — Deka Sales
 *
 * Provides notification state to both the navbar bell and the System Alerts
 * dashboard card via a single React Context, so both always show the same data
 * and never make duplicate REST calls.
 *
 * Usage:
 *   // In Layout.jsx — wrap the shell once:
 *   <NotificationProvider>…</NotificationProvider>
 *
 *   // In any child component:
 *   const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
 *
 * Real-time: the provider subscribes to the 'notification' socket event once.
 * New records are prepended to the local state immediately — no polling needed.
 */

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { fetchNotifications, markNotificationRead, markAllNotificationsRead } from './apiService';
import { getSocket, onConnect } from './chatService';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading]             = useState(true);

  // ── Initial load ──────────────────────────────────────────────────────────
  useEffect(() => {
    fetchNotifications()
      .then(setNotifications)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // ── Real-time updates via WebSocket ───────────────────────────────────────
  // The backend emits 'notification:new' to user_<id> after every DB insert.
  //
  // React child useEffects run before parent useEffects, so NotificationProvider
  // may mount before Layout calls connectSocket() — meaning socket is null here.
  // To handle this race condition, we:
  //   1. Attempt to register immediately via getSocket() (works if socket exists)
  //   2. Also subscribe to the 'connect' event so we re-register on every new
  //      socket connection (covers both the initial race and reconnects)
  useEffect(() => {
    const EVENT = 'notification:new';
    const handler = (notif) => setNotifications((prev) => [notif, ...prev]);

    // Attempt immediate registration in case socket is already connected
    const addListener = () => {
      const sock = getSocket();
      if (!sock) return;
      // Remove first to avoid duplicate listeners on reconnect
      sock.off(EVENT, handler);
      sock.on(EVENT, handler);
    };

    addListener();

    // Re-register after every (re)connect so the listener survives reconnects
    // and also catches the case where connectSocket() hadn't been called yet
    const offConnect = onConnect(addListener);

    return () => {
      getSocket()?.off(EVENT, handler);
      offConnect();
    };
  }, []);

  // ── Actions ───────────────────────────────────────────────────────────────

  const markRead = useCallback(async (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    markNotificationRead(id).catch(() => {});
  }, []);

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    markAllNotificationsRead().catch(() => {});
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, markRead, markAllRead, loading }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}
