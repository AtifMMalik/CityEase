import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  User,
  MapPin,
  Bell,
  Download,
  LogOut,
  LayoutDashboard,
  Shield,
  Info,
  Navigation,
} from 'lucide-react';
import { Card, Button } from '../shared/components/UI';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS, OFFICIAL_ROLES } from '../shared/constants';
import { STRINGS } from '../shared/strings';
import { subscribeWebPush, unsubscribeWebPush } from '../shared/pushHelper';

export default function ProfilePage() {
  const { user, logout, setAuthModalOpen, updateLocationConsent, pushCurrentLocation, refreshMe } = useAuth();
  const [installPrompt, setInstallPrompt] = useState(null);
  const [pushStatus, setPushStatus] = useState('');
  const [locStatus, setLocStatus] = useState('');

  useEffect(() => {
    document.title = 'Profile | CityEase';
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleToggleConsent = async () => {
    if (!user) return;
    const next = !user.locationConsent;
    await updateLocationConsent(next);
    if (next && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          pushCurrentLocation(pos.coords.latitude, pos.coords.longitude, true);
          setLocStatus('Location updated (auto-expires after 1 hour).');
        },
        () => setLocStatus('Location consent saved. Enable browser GPS to update.')
      );
    } else {
      setLocStatus(next ? 'Location consent enabled.' : 'Location cleared and disabled.');
    }
  };

  const handlePushToggle = async () => {
    if (!user) return;
    setPushStatus('');
    if (user.hasPushSubscription) {
      await unsubscribeWebPush();
      await refreshMe();
      setPushStatus('Push alerts turned off.');
    } else {
      const res = await subscribeWebPush();
      if (res.ok) {
        await refreshMe();
        setPushStatus('Web Push alerts enabled.');
      } else {
        setPushStatus(res.reason || 'Could not enable push alerts.');
      }
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-[#0B3D5C]">Profile & Privacy</h1>

      {!user ? (
        <Card className="p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#EBF2F6] text-[#0B3D5C] flex items-center justify-center mx-auto">
            <User className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#17202A]">Not signed in</h2>
          <p className="text-sm text-[#52606D]">
            Sign in with Phone OTP (citizen) or Email/Password (official or demo roles).
          </p>
          <Button onClick={() => setAuthModalOpen(true)}>Sign In</Button>
        </Card>
      ) : (
        <>
          <Card className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-full bg-[#0B3D5C] text-white flex items-center justify-center font-bold text-lg shrink-0">
                {user.name?.[0]?.toUpperCase() || 'C'}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-[#17202A] truncate">{user.name}</div>
                <div className="text-xs text-[#52606D] truncate">{user.email || user.phone}</div>
                <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-[#EBF2F6] text-[#0B3D5C] text-[11px] font-semibold">
                  <Shield className="w-3 h-3" aria-hidden="true" />
                  {ROLE_LABELS[user.role] || user.role}
                </div>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={logout}>
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign out
            </Button>
          </Card>

          {OFFICIAL_ROLES.includes(user.role) && (
            <Link
              to="/admin"
              className="flex items-center justify-between p-4 rounded-lg bg-[#0B3D5C] text-white hover:bg-[#082F47] transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <LayoutDashboard className="w-5 h-5 text-[#0F9D8A]" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold">Open Government Dashboard</div>
                  <div className="text-xs text-white/80">Reports, corridors, heatmaps, alerts & settings</div>
                </div>
              </div>
            </Link>
          )}

          {user.role === 'ambulance_driver' && (
            <Link
              to="/driver"
              className="flex items-center gap-2.5 p-4 rounded-lg bg-[#0B3D5C] text-white hover:bg-[#082F47]"
            >
              <Navigation className="w-5 h-5 text-[#0F9D8A]" aria-hidden="true" />
              <span className="text-sm font-semibold">Open Ambulance Driver Mode</span>
            </Link>
          )}

          <Card className="p-4 space-y-4">
            <h2 className="text-sm font-semibold text-[#17202A]">Privacy & Notifications</h2>

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#0B3D5C] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-sm font-medium text-[#17202A]">Location Consent</div>
                  <p className="text-xs text-[#52606D] mt-0.5">{STRINGS.locationConsent.reason}</p>
                  {locStatus && <p className="text-xs font-medium text-[#0F9D8A] mt-1">{locStatus}</p>}
                </div>
              </div>
              <Button
                size="sm"
                variant={user.locationConsent ? 'accent' : 'secondary'}
                onClick={handleToggleConsent}
                className="shrink-0"
              >
                {user.locationConsent ? 'On' : 'Off'}
              </Button>
            </div>

            <div className="border-t border-[#E2E8F0] pt-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Bell className="w-4 h-4 text-[#0B3D5C] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-sm font-medium text-[#17202A]">Web Push Alerts</div>
                  <p className="text-xs text-[#52606D] mt-0.5">
                    Receive nearby Green Corridor and report status alerts when the app is closed.
                  </p>
                  {pushStatus && <p className="text-xs font-medium text-[#0F9D8A] mt-1">{pushStatus}</p>}
                </div>
              </div>
              <Button
                size="sm"
                variant={user.hasPushSubscription ? 'accent' : 'secondary'}
                onClick={handlePushToggle}
                className="shrink-0"
              >
                {user.hasPushSubscription ? 'Enabled' : 'Enable'}
              </Button>
            </div>
          </Card>

          <Button variant="secondary" className="w-full" onClick={() => setAuthModalOpen(true)}>
            Switch Demo Account / Role
          </Button>
        </>
      )}

      {installPrompt && (
        <Card className="p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-[#17202A]">Install CityEase App</div>
            <p className="text-xs text-[#52606D]">Add to home screen for faster access and offline support.</p>
          </div>
          <Button size="sm" onClick={handleInstall}>
            <Download className="w-4 h-4" aria-hidden="true" />
            Install
          </Button>
        </Card>
      )}

      <Card className="p-4 bg-[#EBF2F6] border-[#C8DCE8]">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[#0B3D5C] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-xs font-semibold text-[#0B3D5C] uppercase tracking-wider">
              {STRINGS.pwaLimits.title}
            </h2>
            <p className="text-xs text-[#17202A] mt-1 leading-relaxed">{STRINGS.pwaLimits.body}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
