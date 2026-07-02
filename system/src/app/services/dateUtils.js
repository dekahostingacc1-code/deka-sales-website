/**
 * dateUtils.js
 * Central date formatting for Deka Sales.
 *
 * formatDate(value)
 *   - Plain "YYYY-MM-DD"         →  "Mar 22, 2026"
 *   - ISO timestamp with time    →  "Mar 22, 2026 · 4:00 PM"
 *   - null / undefined / ""      →  "—"
 *
 * formatDateTime(value)
 *   - Always shows date + time   →  "Mar 22, 2026 · 4:00 PM"
 *   - Intended for created_at, processed_at, login times, etc.
 */

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * formatDate — smart: shows time only when the value actually has one.
 *
 * Plain date strings (YYYY-MM-DD) display as  "Mar 22, 2026"
 * ISO timestamps   (contains "T") display as  "Mar 22, 2026 · 4:00 PM"
 */
export function formatDate(value) {
  if (!value) return '—';

  // Plain date — parse as local midnight so timezone never shifts the day
  if (typeof value === 'string' && DATE_ONLY_RE.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('en-PH', {
      year: 'numeric', month: 'short', day: 'numeric',
    });
  }

  // Full ISO timestamp — show date + time
  const date = new Date(value);
  if (isNaN(date)) return '—';

  const datePart = date.toLocaleDateString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-PH', {
    hour: '2-digit', minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

/**
 * formatDateTime — always shows date + time regardless of input format.
 * Used for: created_at, last_login, processed_at, reviewed_at
 */
export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (isNaN(date)) return '—';

  const datePart = date.toLocaleDateString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-PH', {
    hour: '2-digit', minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}