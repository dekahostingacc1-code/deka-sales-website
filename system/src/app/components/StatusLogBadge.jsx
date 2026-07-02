/**
 * StatusLogBadge — shows "Processed by / Delivered by" info
 * beneath a logistics record when status is terminal.
 */
import { useState, useEffect } from 'react';
import { UserCheck, Clock } from 'lucide-react';
import { fetchStatusLog, createStatusLog } from '../services/apiService';
import { formatDateTime } from '../services/dateUtils';

const TERMINAL = ['finished', 'processed', 'delivered', 'completed'];

export function StatusLogBadge({ tableName, record, onStatusUpdate }) {
  const [log, setLog] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!record?.id) return;
    fetchStatusLog(tableName, record.id)
      .then(setLog)
      .catch(() => {});
  }, [tableName, record?.id]);

  const isTerminal = TERMINAL.some(s => record?.status?.toLowerCase().includes(s));

  const handleStatusChange = async (newStatus) => {
    if (!TERMINAL.some(s => newStatus.toLowerCase().includes(s))) return;
    setLoading(true);
    try {
      const entry = await createStatusLog({ table_name: tableName, record_id: record.id, status: newStatus });
      setLog(p => [entry, ...p]);
      if (onStatusUpdate) onStatusUpdate(newStatus);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (log.length === 0 && !isTerminal) return null;

  return (
    <div className="mt-2 space-y-1">
      {log.map(entry => (
        <div key={entry.id} className="flex items-center gap-2 text-slate-500" style={{ fontSize: '11px' }}>
          <UserCheck style={{ width: '12px', height: '12px', color: '#10b981', flexShrink: 0 }} />
          <span className="font-medium text-slate-600">{entry.status.charAt(0).toUpperCase() + entry.status.slice(1)} by:</span>
          <span>{entry.processed_name}</span>
          <span className="text-slate-300">·</span>
          <Clock style={{ width: '11px', height: '11px' }} />
          <span>{formatDateTime(entry.processed_at)}</span>
        </div>
      ))}
    </div>
  );
}
