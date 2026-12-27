import { useEffect, useState } from 'react';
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
  ArrowRight,
} from 'lucide-react';
import { Card, PageHeader, Button } from '../shared/components/UI';
import PaletteSwitcher from '../shared/components/PaletteSwitcher';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS, OFFICIAL_ROLES } from '../shared/constants';
import { STRINGS } from '../shared/strings';
import { subscribeWebPush, unsubscribeWebPush } from '../shared/pushHelper';

function ToggleSwitch({ checked, onToggle, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
        checked
          ? 'bg-[#0E7C6B] border-[#0A6254]'
          : 'bg-[#E3E1DA] border-[#8A877E]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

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
      <PageHeader
        eyebrow="Account"
        title="Profile & Privacy"
        description="Manage notification preferences, location consent, and role access."
      />

      {!user ? (
        <Card className="p-8 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#EFECE4] border border-[#E3E1DA] text-[#162B44] flex items-center justify-center mx-auto">
            <User className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-[#14171D] m-0">Not signed in</h2>
          <p className="text-sm text-[#525866] max-w-xs mx-auto m-0">
            Sign in with Phone OTP (citizen) or Email &amp; Password (official or demo roles).
          </p>
          <div className="pt-2">
            <Button onClick={() => setAuthModalOpen(true)}>Sign In</Button>
          </div>
        </Card>
      ) : (
        <>
          <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-13 h-13 rounded-2xl bg-[#162B44] text-white flex items-center justify-center font-display font-bold text-xl shrink-0 shadow-[0_2px_8px_rgba(22,43,68,0.22)]">
                {user.name?.[0]?.toUpperCase() || 'C'}
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-[#14171D] text-base truncate">
                  {user.name}
                </div>
                <div className="text-xs font-mono text-[#525866] truncate mt-0.5">
                  {user.email || user.phone}
                </div>
                <div className="inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 rounded-full bg-[#EDF2F7] border border-[#C9D6E5] text-[#162B44] text-[11px] font-semibold">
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
              className="bento-tile flex items-center justify-between p-4 sm:p-5 rounded-2xl bg-[#162B44] text-white no-underline shadow-[0_4px_14px_-4px_rgba(22,43,68,0.3)]"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/12 flex items-center justify-center shrink-0">
                  <LayoutDashboard className="w-5 h-5 text-[#46C1AC]" aria-hidden="true" />
                </div>
                <div>
                  <div className="font-display text-sm font-bold">Open Government Dashboard</div>
                  <div className="text-xs text-white/80">
                    Reports, corridors, heatmaps, alerts &amp; settings
                  </div>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
            </Link>
          )}

          {user.role === 'ambulance_driver' && (
            <Link
              to="/driver"
              className="bento-tile flex items-center justify-between p-4 sm:p-5 rounded-2xl bg-[#162B44] text-white no-underline"
            >
              <div className="flex items-center gap-3">
                <Navigation className="w-5 h-5 text-[#46C1AC]" aria-hidden="true" />
                <span className="text-sm font-bold">Open Ambulance Driver Mode</span>
              </div>
              <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
            </Link>
          )}

          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#14171D] m-0">Privacy &amp; Notifications</h2>

            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EFECE4] text-[#162B44] flex items-center justify-center shrink-0 mt-0.5">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#14171D]">Location Consent</div>
                  <p className="text-xs text-[#525866] mt-0.5 leading-relaxed m-0">
                    {STRINGS.locationConsent.reason}
                  </p>
                  {locStatus && (
                    <p className="text-xs font-semibold text-[#0A5F52] mt-1 m-0">{locStatus}</p>
                  )}
                </div>
              </div>
              <ToggleSwitch
                checked={Boolean(user.locationConsent)}
                onToggle={handleToggleConsent}
                label="Toggle location consent"
              />
            </div>

            <div className="border-t border-[#E3E1DA] pt-4 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EFECE4] text-[#162B44] flex items-center justify-center shrink-0 mt-0.5">
                  <Bell className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#14171D]">Web Push Alerts</div>
                  <p className="text-xs text-[#525866] mt-0.5 leading-relaxed m-0">
                    Receive nearby Green Corridor and report status alerts when the app is closed.
                  </p>
                  {pushStatus && (
                    <p className="text-xs font-semibold text-[#0A5F52] mt-1 m-0">{pushStatus}</p>
                  )}
                </div>
              </div>
              <ToggleSwitch
                checked={Boolean(user.hasPushSubscription)}
                onToggle={handlePushToggle}
                label="Toggle web push alerts"
              />
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <div>
              <h2 className="text-sm font-bold text-text m-0">Appearance Palette</h2>
              <p className="text-xs text-muted m-0 mt-0.5">
                Choose your preferred look — opens in crisp Mono by default.
              </p>
            </div>
            <PaletteSwitcher />
          </Card>

          <Button variant="secondary" className="w-full" onClick={() => setAuthModalOpen(true)}>
            Switch Demo Account / Role
          </Button>
        </>
      )}

      {installPrompt && (
        <Card className="p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-[#14171D]">Install CityEase App</div>
            <p className="text-xs text-[#525866] m-0">
              Add to home screen for faster access and offline support.
            </p>
          </div>
          <Button size="sm" onClick={handleInstall}>
            <Download className="w-4 h-4" aria-hidden="true" />
            Install
          </Button>
        </Card>
      )}

      <Card className="p-4 bg-[#EDF2F7] border-[#C9D6E5]">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[#162B44] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-[11px] font-mono font-bold text-[#162B44] uppercase tracking-wider m-0">
              {STRINGS.pwaLimits.title}
            </h2>
            <p className="text-xs text-[#14171D] mt-1 leading-relaxed m-0">
              {STRINGS.pwaLimits.body}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
