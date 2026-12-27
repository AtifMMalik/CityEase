import { useState, useEffect } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import { Home, FileText, Bell, User, Search, WifiOff, LayoutDashboard, LogIn } from 'lucide-react';
import { BrandMark, NativeDialog } from '../shared/components/UI';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { STRINGS } from '../shared/strings';
import { OFFICIAL_ROLES } from '../shared/constants';
import api from '../api/client';

export default function CitizenLayout() {
  const { user, isOnline, queuedCount, setAuthModalOpen, syncOfflineQueue } = useAuth();
  const { toast } = useSocket();
  const navigate = useNavigate();

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ reports: [], alerts: [] });

  const serviceItems = [
    { label: 'Grievance — Roads, lights, water, drains', to: '/report/grievance' },
    { label: 'SafeReport — Crime & Bribery', to: '/report/safereport' },
    { label: 'CleanSpot — Garbage & dumping', to: '/report/cleanspot' },
    { label: 'Green Corridor — Ambulance alerts', to: '/corridor' },
    ...(user?.role === 'ambulance_driver' ? [{ label: 'Driver Mode — Assigned corridor', to: '/driver' }] : []),
  ];

  useEffect(() => {
    if (!searchOpen || !query.trim()) {
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const [repRes, altRes] = await Promise.all([
          user ? api.get('/api/reports', { params: { mine: 'true', q: query.trim(), limit: 5 } }) : Promise.resolve({ data: { reports: [] } }),
          api.get('/api/alerts'),
        ]);
        const qLower = query.toLowerCase();
        setResults({
          reports: repRes.data.reports || [],
          alerts: (altRes.data.alerts || []).filter(
            (a) => a.title.toLowerCase().includes(qLower) || a.body.toLowerCase().includes(qLower)
          ).slice(0, 4),
        });
      } catch {
        // offline search gracefully shows services only
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, searchOpen, user]);

  const filteredServices = serviceItems.filter((s) =>
    !query.trim() || s.label.toLowerCase().includes(query.toLowerCase())
  );

  const isOfficial = user && OFFICIAL_ROLES.includes(user.role);

  return (
    <div className="min-h-[100svh] flex flex-col bg-[#F7F9FA] text-[#17202A]">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Offline Banner */}
      {!isOnline && (
        <div
          className="bg-[#FDF5E3] border-b border-[#F2D99C] text-[#8C5E04] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
          role="status"
          aria-live="polite"
        >
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{STRINGS.offline.banner}</span>
        </div>
      )}

      {/* Queued Offline Sync Strip */}
      {isOnline && queuedCount > 0 && (
        <div className="bg-[#EBF2F6] border-b border-[#C8DCE8] text-[#0B3D5C] px-4 py-2 text-xs font-medium flex items-center justify-between gap-2">
          <span>{queuedCount} queued report(s) waiting to send.</span>
          <button
            type="button"
            onClick={syncOfflineQueue}
            className="underline font-semibold cursor-pointer"
          >
            Send now
          </button>
        </div>
      )}

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="shrink-0 no-underline" aria-label="CityEase Home">
            <BrandMark size={32} showText subtitle="Citizen Portal" />
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setQuery(''); setResults({ reports: [], alerts: [] }); setSearchOpen(true); }}
              aria-label="Search services, reports, and alerts"
              className="inline-flex items-center gap-2 px-3 h-10 rounded-lg border border-[#E2E8F0] bg-[#F7F9FA] hover:bg-[#EBF2F6] text-sm text-[#52606D] cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Search</span>
            </button>

            {isOfficial && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg bg-[#EBF2F6] text-[#0B3D5C] text-xs font-semibold hover:bg-[#DCE8F0]"
              >
                <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>
            )}

            {!user && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg bg-[#0B3D5C] text-white text-sm font-medium hover:bg-[#082F47] cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 w-full max-w-3xl mx-auto px-4 pt-5 pb-24">
        <Outlet />
      </main>

      {/* Live Toast */}
      {toast && (
        <div
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium max-w-[90vw] ${
            toast.tone === 'emergency'
              ? 'bg-[#D64045] text-white'
              : toast.tone === 'warning'
              ? 'bg-[#8C5E04] text-white'
              : 'bg-[#0B3D5C] text-white'
          }`}
          role="status"
          aria-live="polite"
        >
          {toast.message}
        </div>
      )}

      {/* Bottom Navigation (Mobile First) */}
      <nav
        aria-label="Primary"
        className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2E8F0] pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="max-w-3xl mx-auto grid grid-cols-4 h-16 m-0 p-0 list-none">
          {[
            { to: '/', label: STRINGS.nav.home, icon: Home, end: true },
            { to: '/reports', label: STRINGS.nav.reports, icon: FileText },
            { to: '/alerts', label: STRINGS.nav.alerts, icon: Bell },
            { to: '/profile', label: STRINGS.nav.profile, icon: User },
          ].map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center h-full gap-1 text-[11px] font-medium transition-colors ${
                    isActive ? 'text-[#0B3D5C]' : 'text-[#52606D] hover:text-[#0B3D5C]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-5 h-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.8]'}`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Global Search Dialog */}
      <NativeDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Search CityEase"
        titleId="global-search-title"
        maxWidth="max-w-md"
      >
        <label htmlFor="global-search-input" className="visually-hidden">
          Search services, reports, and alerts
        </label>
        <input
          id="global-search-input"
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={STRINGS.nav.searchPlaceholder}
          className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm mb-4"
        />

        <div className="space-y-4">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52606D] mb-2">Services</h2>
            <div className="space-y-1">
              {filteredServices.map((s) => (
                <button
                  key={s.to}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate(s.to);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-[#EBF2F6] text-sm font-medium text-[#0B3D5C] cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {results.reports.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52606D] mb-2">My Reports</h2>
              <div className="space-y-1">
                {results.reports.map((r) => (
                  <button
                    key={r._id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/reports/${r._id}`);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#EBF2F6] cursor-pointer"
                  >
                    <div className="text-xs font-mono text-[#0F9D8A]">{r.trackingId}</div>
                    <div className="text-sm font-medium text-[#17202A] truncate">{r.title}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.alerts.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52606D] mb-2">Active Alerts</h2>
              <div className="space-y-1">
                {results.alerts.map((a) => (
                  <button
                    key={a._id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate('/alerts');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#EBF2F6] cursor-pointer"
                  >
                    <div className="text-sm font-medium text-[#17202A]">{a.title}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </NativeDialog>
    </div>
  );
}
