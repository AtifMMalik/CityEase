import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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

  const [tab, setTab] = useState('otp'); // 'otp' | 'official'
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
      // Fall back to local dummy session when backend/DB is not running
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
      <div className="flex gap-1 p-1 bg-[#F1F5F9] rounded-lg mb-4" role="tablist" aria-label="Sign in method">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'otp'}
          onClick={() => { setTab('otp'); setError(''); }}
          className={`flex-1 py-2 text-sm font-medium rounded-md cursor-pointer min-h-[40px] ${
            tab === 'otp' ? 'bg-white text-[#0B3D5C] shadow-xs' : 'text-[#52606D]'
          }`}
        >
          Citizen (Phone OTP)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'official'}
          onClick={() => { setTab('official'); setError(''); }}
          className={`flex-1 py-2 text-sm font-medium rounded-md cursor-pointer min-h-[40px] ${
            tab === 'official' ? 'bg-white text-[#0B3D5C] shadow-xs' : 'text-[#52606D]'
          }`}
        >
          Official / Staff
        </button>
      </div>

      <ErrorBanner message={error} />

      {tab === 'otp' ? (
        !otpSent ? (
          <form onSubmit={handleRequestOtp} className="space-y-4 mt-3">
            <div>
              <label htmlFor="auth-phone" className="block text-sm font-medium text-[#17202A] mb-1">
                Phone number
              </label>
              <input
                id="auth-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919876543210"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm focus:border-[#0B3D5C]"
              />
            </div>
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-[#17202A] mb-1">
                Full name (for new accounts)
              </label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Optional"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm focus:border-[#0B3D5C]"
              />
            </div>
            <Button type="submit" loading={loading} className="w-full">
              Send OTP
            </Button>
            <p className="text-xs text-[#52606D]">
              Development mode: mock SMS prints OTP to the server console.
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4 mt-3">
            {devOtpHint && (
              <div className="p-2.5 rounded-lg bg-[#E6F6F3] border border-[#9ADACD] text-xs text-[#0B6E5F]">
                Dev OTP (from mock SMS adapter): <strong className="font-mono">{devOtpHint}</strong>
              </div>
            )}
            <div>
              <label htmlFor="auth-otp" className="block text-sm font-medium text-[#17202A] mb-1">
                Enter 6-digit OTP sent to {phone}
              </label>
              <input
                id="auth-otp"
                type="text"
                inputMode="numeric"
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-base font-mono tracking-widest focus:border-[#0B3D5C]"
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
        <form onSubmit={handleOfficialLogin} className="space-y-4 mt-3">
          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-[#17202A] mb-1">
              Official email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@cityease.gov"
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm focus:border-[#0B3D5C]"
            />
          </div>
          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-[#17202A] mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm focus:border-[#0B3D5C]"
            />
          </div>
          <Button type="submit" loading={loading} className="w-full">
            Sign In to Dashboard
          </Button>
        </form>
      )}

      {demoAccounts.length > 0 && (
        <div className="mt-5 pt-4 border-t border-[#E2E8F0]">
          <p className="text-xs font-semibold text-[#52606D] uppercase tracking-wider mb-2">
            Quick Demo Accounts
          </p>
          <div className="grid grid-cols-2 gap-2">
            {demoAccounts.map((acc) => (
              <button
                key={acc.role}
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemo(acc)}
                className="text-left px-2.5 py-2 rounded-lg border border-[#E2E8F0] hover:border-[#0B3D5C] hover:bg-[#EBF2F6] transition-colors cursor-pointer min-h-[44px]"
              >
                <div className="text-xs font-semibold text-[#0B3D5C] truncate">{acc.label}</div>
                <div className="text-[11px] text-[#52606D] truncate">{acc.identifier}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </NativeDialog>
  );
}
