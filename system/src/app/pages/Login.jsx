import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Factory, Eye, EyeOff, LogIn, AlertCircle, ArrowLeft } from 'lucide-react';
import { login } from '../services/authService';
import { connectSocket, disconnectSocket } from '../services/chatService';

export function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setError('');
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email.trim() || !form.password.trim()) {
      setError('Please enter both email and password.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await login(form.email.trim(), form.password);
      // JWT is set as an httpOnly cookie by the backend — only the user profile
      // (non-sensitive) is kept client-side, for immediate UI rendering.
      localStorage.setItem('user', JSON.stringify(data.user));

      // Always disconnect any existing socket before connecting a new one.
      // Without this, a previous user's socket (still connected from a session
      // that did not call Sign Out) would be reused here, causing the new user's
      // messages to be stored under the previous user's identity on the server.
      disconnectSocket();
      connectSocket();

      // Role-based redirect
      if (data.user.role === 'admin') {
        navigate('/admin/users');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">

      {/* Left panel — brand */}
      <div className="hidden lg:flex lg:w-1/2 bg-slate-900 flex-col justify-between p-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Factory className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-white font-semibold" style={{ fontSize: '16px' }}>Deka Sales</p>
            <p className="text-slate-400" style={{ fontSize: '11px' }}>Warlen Industrial Sales Corporation</p>
          </div>
        </div>

        <div>
          <h1 className="text-white font-semibold mb-4" style={{ fontSize: '32px', lineHeight: '1.3' }}>
            Manage your industrial<br />operations — all in one place.
          </h1>
          <p className="text-slate-400" style={{ fontSize: '15px', lineHeight: '1.7' }}>
            From material requests and logistics to accounting and billing,
            Deka Sales gives your team full operational visibility.
          </p>
          <div className="flex flex-wrap gap-2 mt-8">
            {['Dashboard', 'Accounting', 'Logistics', 'Material Request', 'Disbursement', 'Billing'].map((f) => (
              <span key={f} className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-full" style={{ fontSize: '12px', fontWeight: 500 }}>
                {f}
              </span>
            ))}
          </div>
        </div>

        <p className="text-slate-600" style={{ fontSize: '12px' }}>
          © {new Date().getFullYear()} Deka Sales - Warlen Industrial Sales Corporation. All rights reserved.
        </p>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">

          {/* Mobile logo */}
          <div className="flex items-center gap-3 mb-10 lg:hidden">
            <div className="w-9 h-9 bg-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
              <Factory className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-slate-900 font-semibold" style={{ fontSize: '15px' }}>Deka Sales</p>
              <p className="text-slate-400" style={{ fontSize: '11px' }}>Warlen Industrial Corporation</p>
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-slate-900 font-semibold mb-1" style={{ fontSize: '26px' }}>Welcome back</h2>
            <p className="text-slate-500" style={{ fontSize: '14px' }}>Sign in to your account to continue</p>
          </div>

          {error && (
            <div className="flex items-start gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-lg mb-6">
              <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
              <p className="text-red-700" style={{ fontSize: '13px' }}>{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                autoFocus
                value={form.email}
                onChange={handleChange}
                placeholder="you@dekasales.com"
                className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                style={{ fontSize: '14px' }}
              />
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password" className="block text-slate-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  className="w-full px-4 py-2.5 pr-11 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                  style={{ fontSize: '14px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white rounded-lg transition-colors"
              style={{ fontSize: '14px', fontWeight: 600 }}
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  Sign in
                </>
              )}
            </button>
          </form>

          <p className="text-center text-slate-400 mt-8" style={{ fontSize: '12px' }}>
            Employee accounts are managed by your administrator.
          </p>

          <div className="flex justify-center mt-5">
            <a
              href={import.meta.env.VITE_WEBSITE_URL}
              className="flex items-center gap-1.5 text-slate-400 hover:text-slate-600 transition-colors"
              style={{ fontSize: '12px' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Website
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
