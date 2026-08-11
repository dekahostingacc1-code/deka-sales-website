import { useState, useEffect } from 'react';
import { User, Mail, Shield, Building2, MapPin, Clock, Calendar, CheckCircle2, XCircle, Lock, Eye, EyeOff } from 'lucide-react';
import { fetchProfile, changePassword } from '../services/apiService';
import { formatDateTime } from '../services/dateUtils';

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-slate-100 last:border-0">
      <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
        <Icon className="w-4 h-4 text-slate-500" />
      </div>
      <div>
        <p className="text-slate-400" style={{ fontSize: '11px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
        <p className="text-slate-800 mt-0.5" style={{ fontSize: '14px', fontWeight: 500 }}>{value || '—'}</p>
      </div>
    </div>
  );
}

function PasswordField({ label, name, value, onChange }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="block text-slate-500 mb-1" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          name={name}
          value={value}
          onChange={onChange}
          className="w-full border border-slate-200 rounded-lg px-3 py-2 pr-10 text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-300 bg-slate-50"
          style={{ fontSize: '13px' }}
        />
        <button
          type="button"
          onClick={() => setShow(s => !s)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

const emptyPw = { current_password: '', new_password: '', confirm_password: '' };

export function Profile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [pwForm, setPwForm] = useState(emptyPw);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  useEffect(() => {
    fetchProfile()
      .then(setProfile)
      .catch(() => setError('Failed to load profile. Please try again.'))
      .finally(() => setLoading(false));
  }, []);

  const handlePwField = (e) => setPwForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const handlePasswordChange = async () => {
    setPwError(''); setPwSuccess('');
    if (!pwForm.current_password || !pwForm.new_password || !pwForm.confirm_password)
      return setPwError('All password fields are required.');
    if (pwForm.new_password !== pwForm.confirm_password)
      return setPwError('New password and confirmation do not match.');
    if (pwForm.new_password.length < 8)
      return setPwError('New password must be at least 8 characters.');

    setPwLoading(true);
    try {
      await changePassword(pwForm);
      setPwSuccess('Password changed successfully.');
      setPwForm(emptyPw);
    } catch (err) {
      setPwError(err.message || 'Failed to update password.');
    } finally {
      setPwLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
          <p className="text-slate-400" style={{ fontSize: '14px' }}>Loading profile…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="text-center">
          <XCircle className="w-10 h-10 text-red-300 mx-auto mb-3" />
          <p className="text-slate-600" style={{ fontSize: '14px' }}>{error}</p>
        </div>
      </div>
    );
  }

  const initials = profile?.username?.slice(0, 2).toUpperCase() || '??';

  return (
    <div className="max-w-3xl mx-auto space-y-6">

      {/* Header card */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex items-center gap-5">
        <div className="w-16 h-16 bg-orange-500 rounded-2xl flex items-center justify-center flex-shrink-0">
          <span className="text-white font-bold" style={{ fontSize: '22px' }}>{initials}</span>
        </div>
        <div className="flex-1">
          <h1 className="text-slate-900 font-semibold" style={{ fontSize: '20px' }}>{profile?.username}</h1>
          <p className="text-slate-500 mt-0.5" style={{ fontSize: '14px' }}>{profile?.email}</p>
          <div className="flex items-center gap-2 mt-2">
            <span className="px-2.5 py-1 bg-orange-100 text-orange-700 rounded-full" style={{ fontSize: '12px', fontWeight: 500 }}>
              {profile?.role}
            </span>
            {profile?.is_active ? (
              <span className="flex items-center gap-1.5 px-2.5 py-1 bg-green-100 text-green-700 rounded-full" style={{ fontSize: '12px', fontWeight: 500 }}>
                <CheckCircle2 className="w-3 h-3" /> Active
              </span>
            ) : (
              <span className="flex items-center gap-1.5 px-2.5 py-1 bg-red-100 text-red-600 rounded-full" style={{ fontSize: '12px', fontWeight: 500 }}>
                <XCircle className="w-3 h-3" /> Inactive
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Account info */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-slate-800 mb-4" style={{ fontSize: '15px', fontWeight: 600 }}>Account Information</h2>
          <InfoRow icon={User} label="Username" value={profile?.username} />
          <InfoRow icon={Mail} label="Email" value={profile?.email} />
          <InfoRow icon={Shield} label="Role" value={profile?.role} />
          <InfoRow icon={Calendar} label="Account Created" value={formatDateTime(profile?.created_at)} />
          <InfoRow icon={Clock} label="Last Login" value={formatDateTime(profile?.last_login)} />
        </div>

        {/* Branch access */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-slate-800 mb-4" style={{ fontSize: '15px', fontWeight: 600 }}>Branch Access</h2>
          {profile?.branches?.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Building2 className="w-8 h-8 text-slate-200 mb-2" />
              <p className="text-slate-400" style={{ fontSize: '13px' }}>No branches assigned.</p>
              <p className="text-slate-300 mt-1" style={{ fontSize: '12px' }}>Contact your administrator.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {profile?.branches?.map((b) => (
                <div key={b.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Building2 className="w-4 h-4 text-orange-500" />
                  </div>
                  <div>
                    <p className="text-slate-800" style={{ fontSize: '13px', fontWeight: 500 }}>{b.branch_name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-slate-400" style={{ fontSize: '11px' }}>{b.branch_code}</span>
                      {b.city && (
                        <>
                          <span className="text-slate-200">·</span>
                          <span className="flex items-center gap-1 text-slate-400" style={{ fontSize: '11px' }}>
                            <MapPin className="w-3 h-3" />{b.city}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Change Password */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-slate-800 mb-1 flex items-center gap-2" style={{ fontSize: '15px', fontWeight: 600 }}>
          <Lock className="w-4 h-4 text-orange-500" /> Change Password
        </h2>
        <p className="text-slate-400 mb-5" style={{ fontSize: '12px' }}>Update your account password. You must enter your current password to confirm.</p>

        {pwError && (
          <div className="flex items-center gap-2 px-3 py-2.5 mb-4 bg-red-50 border border-red-200 rounded-lg">
            <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
            <p className="text-red-700" style={{ fontSize: '13px' }}>{pwError}</p>
          </div>
        )}
        {pwSuccess && (
          <div className="flex items-center gap-2 px-3 py-2.5 mb-4 bg-green-50 border border-green-200 rounded-lg">
            <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
            <p className="text-green-700" style={{ fontSize: '13px' }}>{pwSuccess}</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
          <PasswordField label="Current Password" name="current_password" value={pwForm.current_password} onChange={handlePwField} />
          <PasswordField label="New Password" name="new_password" value={pwForm.new_password} onChange={handlePwField} />
          <PasswordField label="Confirm New Password" name="confirm_password" value={pwForm.confirm_password} onChange={handlePwField} />
        </div>

        <button
          onClick={handlePasswordChange}
          disabled={pwLoading}
          className="px-5 py-2.5 bg-orange-500 text-white rounded-lg hover:bg-orange-600 disabled:bg-orange-300 transition-colors flex items-center gap-2"
          style={{ fontSize: '13px', fontWeight: 500 }}
        >
          {pwLoading && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
          Update Password
        </button>
      </div>

    </div>
  );
}
