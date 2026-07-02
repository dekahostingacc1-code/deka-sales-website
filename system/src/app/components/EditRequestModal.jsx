/**
 * EditRequestModal — shown when an employee clicks "Edit" on any record.
 * If they are the creator, they see a direct edit form but submit as an edit request.
 * Admins can edit directly (bypass approval).
 */
import { useState } from 'react';
import { X, AlertCircle, Send, CheckCircle2 } from 'lucide-react';
import { createEditRequest, reviewEditRequest } from '../services/apiService';

function getUser() {
  try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; }
}

export function EditRequestModal({ tableName, record, fields, onClose, onDirectUpdate }) {
  const user = getUser();
  const isAdmin = user.role === 'admin';
  const isCreator = record.created_by_user_id === user.id;

  const [form, setForm] = useState(
    fields.reduce((acc, f) => ({ ...acc, [f.key]: record[f.key] ?? '' }), {})
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleField = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const handleSubmit = async () => {
    setError(''); setSuccess('');
    setSubmitting(true);
    try {
      if (isAdmin) {
        // Admin: apply directly
        await onDirectUpdate(form);
        setSuccess('Record updated successfully.');
        setTimeout(onClose, 1200);
      } else {
        // Employee: submit edit request
        await createEditRequest({
          table_name: tableName,
          record_id: record.id,
          proposed_data: form,
          original_data: fields.reduce((acc, f) => ({ ...acc, [f.key]: record[f.key] }), {}),
        });
        setSuccess(isCreator
          ? 'Edit request submitted. Awaiting admin approval.'
          : 'Edit permission request sent to admin.');
        setTimeout(onClose, 2000);
      }
    } catch (err) {
      setError(err.message || 'Failed to submit.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div>
            <h3 className="text-slate-800 font-semibold" style={{ fontSize: '15px' }}>
              {isAdmin ? 'Edit Record' : 'Request Edit'}
            </h3>
            {!isAdmin && (
              <p className="text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>
                {isCreator ? 'You created this — your changes need admin approval.' : 'Request permission to edit this record.'}
              </p>
            )}
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-3">
          {error && (
            <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <p className="text-red-700" style={{ fontSize: '13px' }}>{error}</p>
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 px-3 py-2.5 bg-green-50 border border-green-200 rounded-lg">
              <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
              <p className="text-green-700" style={{ fontSize: '13px' }}>{success}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {fields.map(f => (
              <div key={f.key} className={f.wide ? 'col-span-2' : ''}>
                <label className="block text-slate-600 mb-1" style={{ fontSize: '12px', fontWeight: 500 }}>{f.label}</label>
                {f.type === 'select' ? (
                  <select name={f.key} value={form[f.key]} onChange={handleField}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }}>
                    {f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : f.type === 'textarea' ? (
                  <textarea name={f.key} value={form[f.key]} onChange={handleField} rows={3}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50 resize-none"
                    style={{ fontSize: '13px' }} />
                ) : (
                  <input type={f.type || 'text'} name={f.key} value={form[f.key]} onChange={handleField}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 bg-slate-50"
                    style={{ fontSize: '13px' }} />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-3 px-5 pb-5">
          <button onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
            style={{ fontSize: '13px' }}>Cancel</button>
          <button onClick={handleSubmit} disabled={submitting}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white transition-colors"
            style={{ fontSize: '13px' }}>
            {submitting && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
            {isAdmin ? 'Save Changes' : <><Send className="w-3.5 h-3.5" /> Submit Request</>}
          </button>
        </div>
      </div>
    </div>
  );
}
