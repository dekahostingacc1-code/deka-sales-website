/**
 * DateSeparator.jsx
 * Divider shown between messages sent on different days, in a message
 * thread — shared by ChatWidget.jsx (direct messages) and Channels.jsx
 * (channel discussion threads), since neither shares its message-bubble
 * rendering with the other.
 */

export function DateSeparator({ label }) {
  return (
    <div className="flex items-center gap-3 py-1">
      <div className="flex-1 h-px bg-slate-200" />
      <span className="text-slate-400 font-medium flex-shrink-0" style={{ fontSize: '11px' }}>
        {label}
      </span>
      <div className="flex-1 h-px bg-slate-200" />
    </div>
  );
}
