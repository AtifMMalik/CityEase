import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { NativeDialog, Button, ErrorBanner } from './UI';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import { OFFICIAL_ROLES } from '../constants';

const FALLBACK_DEMO_ACCOUNTS = [
  { label: 'Citizen (User)', role: 'citizen', identifier: 'citizen@cityease.gov', password: 'demo1234' },
  { label: 'Super Admin', role: 'super_admin', identifier: 'admin@cityease.gov', password: 'CityEase@123' },
  { label: 'Police Officer', role: 'police_officer', identifier: 'police@cityease.gov', password: 'CityEase@123' },
  { label: 'Vigilance Officer', role: 'vigilance_officer', identifier: 'vigilance@cityease.gov', password: 'CityEase@123' },
  { label: 'Municipal Officer (Ward 1)', role: 'municipal_officer', identifier: 'ward1@cityease.gov', password: 'CityEase@123' },
  { label: 'Department Officer (Ward 2)', role: 'department_officer', identifier: 'officer@cityease.gov', password: 'CityEase@123' },
  { label: 'Dispatcher', role: 'dispatcher', identifier: 'dispatcher@cityease.gov', password: 'CityEase@123' },
  { label: 'Ambulance Driver', role: 'ambulance_driver', identifier: 'driver@cityease.gov', password: 'CityEase@123' },
];

export default function AuthModal() {
  const { authModalOpen, setAuthModalOpen, requestOtp, verifyOtp, loginWithPassword, loginAsDummy } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState('otp');
  const [phone, setPhone] = useState('+919876543210');
  const [name, setName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('CityEase@123');

  const [demoAccounts, setDemoAccounts] = useState(FALLBACK_DEMO_ACCOUNTS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authModalOpen) {
      api.get('/api/auth/demo-accounts').then(({ data }) => {
        setError('');
        if (data.accounts?.length) setDemoAccounts(data.accounts);
      }).catch(() => {
        setDemoAccounts(FALLBACK_DEMO_ACCOUNTS);
      });
    }
  }, [authModalOpen]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await requestOtp(phone);
      setOtpSent(true);
      if (res.devOtp) {
        setDevOtpHint(res.devOtp);
        setOtpCode(res.devOtp);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await verifyOtp(phone, otpCode, name);
      setOtpSent(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid OTP code.');
    } finally {
      setLoading(false);
    }
  };

  const handleOfficialLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const u = await loginWithPassword(email, password);
      if (OFFICIAL_ROLES.includes(u.role)) {
        navigate('/admin');
      } else if (u.role === 'ambulance_driver') {
        navigate('/driver');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (acc) => {
    setError('');
    setLoading(true);
    try {
      if (acc.role === 'citizen') {
        const res = await requestOtp(acc.phone || '+919876543210');
        await verifyOtp(acc.phone || '+919876543210', res.devOtp || '123456');
        navigate('/');
      } else {
        const u = await loginWithPassword(acc.identifier, acc.password);
        if (OFFICIAL_ROLES.includes(u.role)) navigate('/admin');
        else if (u.role === 'ambulance_driver') navigate('/driver');
      }
    } catch {
      const u = loginAsDummy(acc.role);
      if (OFFICIAL_ROLES.includes(u.role)) navigate('/admin');
      else if (u.role === 'ambulance_driver') navigate('/driver');
      else navigate('/');
    } finally {
      setLoading(false);
    }
  };

  return (
    <NativeDialog
      open={authModalOpen}
      onClose={() => setAuthModalOpen(false)}
      title="Sign in to CityEase"
      titleId="auth-modal-title"
      maxWidth="max-w-md"
    >
      <div className="flex gap-1 p-1 bg-surface-muted rounded-xl mb-4" role="tablist" aria-label="Sign in method">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'otp'}
          onClick={() => { setTab('otp'); setError(''); }}
          className={`flex-1 py-2 text-[13px] font-semibold rounded-[9px] cursor-pointer min-h-[40px] transition-all ${
            tab === 'otp'
              ? 'bg-white text-text shadow-[0_1px_2px_rgba(20,23,29,0.08)]'
              : 'text-muted hover:text-text'
          }`}
        >
          Citizen (OTP)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'official'}
          onClick={() => { setTab('official'); setError(''); }}
          className={`flex-1 py-2 text-[13px] font-semibold rounded-[9px] cursor-pointer min-h-[40px] transition-all ${
            tab === 'official'
              ? 'bg-white text-text shadow-[0_1px_2px_rgba(20,23,29,0.08)]'
              : 'text-muted hover:text-text'
          }`}
        >
          Official / Staff
        </button>
      </div>

      <ErrorBanner message={error} />

      {tab === 'otp' ? (
        !otpSent ? (
          <form onSubmit={handleRequestOtp} className="space-y-3.5 mt-3">
            <div>
              <label htmlFor="auth-phone" className="block text-[13px] font-semibold text-text mb-1.5">
                Phone number
              </label>
              <input
                id="auth-phone"
                type="tel"
                autoComplete="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919876543210"
                className="control-input font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="auth-name" className="block text-[13px] font-semibold text-text mb-1.5">
                Full name <span className="font-normal text-muted">(for new accounts)</span>
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Optional"
                className="control-input"
              />
            </div>
            <Button type="submit" loading={loading} className="w-full">
              Send OTP
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
            <p className="text-[11.5px] text-muted m-0">
              Development mode: mock SMS prints OTP to the server console.
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-3.5 mt-3">
            {devOtpHint && (
              <div className="p-3 rounded-xl bg-accent-soft border border-accent-soft-border text-xs text-accent-text">
                Dev OTP (from mock SMS adapter): <strong className="font-mono">{devOtpHint}</strong>
              </div>
            )}
            <div>
              <label htmlFor="auth-otp" className="block text-[13px] font-semibold text-text mb-1.5">
                Enter 6-digit OTP sent to <span className="font-mono">{phone}</span>
              </label>
              <input
                id="auth-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="control-input font-mono tracking-[0.22em] text-center tabular-nums"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setOtpSent(false)} className="flex-1">
                Change Number
              </Button>
              <Button type="submit" loading={loading} className="flex-1">
                Verify & Sign In
              </Button>
            </div>
          </form>
        )
      ) : (
        <form onSubmit={handleOfficialLogin} className="space-y-3.5 mt-3">
          <div>
            <label htmlFor="auth-email" className="block text-[13px] font-semibold text-text mb-1.5">
              Official email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@cityease.gov"
              className="control-input"
            />
          </div>
          <div>
            <label htmlFor="auth-password" className="block text-[13px] font-semibold text-text mb-1.5">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="control-input"
            />
          </div>
          <Button type="submit" loading={loading} className="w-full">
            Sign In to Dashboard
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </form>
      )}

      {demoAccounts.length > 0 && (
        <div className="mt-5 pt-4 border-t border-border">
          <p className="text-[11px] font-mono font-semibold text-muted uppercase tracking-wider mb-2.5">
            Quick Demo Accounts
          </p>
          <div className="grid grid-cols-2 gap-2">
            {demoAccounts.map((acc) => (
              <button
                key={acc.role}
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemo(acc)}
                className="text-left px-3 py-2.5 rounded-xl border border-border bg-surface-subtle hover:border-primary hover:bg-white transition-all cursor-pointer min-h-[48px] disabled:opacity-55"
              >
                <div className="text-xs font-semibold text-text truncate">{acc.label}</div>
                <div className="text-[10.5px] font-mono text-muted truncate mt-0.5">{acc.identifier}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </NativeDialog>
  );
}
