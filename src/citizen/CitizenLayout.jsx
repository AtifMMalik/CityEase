import { useState, useEffect } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import {
  Home,
  FileText,
  Bell,
  User,
  Search,
  WifiOff,
  LayoutDashboard,
  LogIn,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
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
    { label: 'Grievance', desc: 'Roads, lights, water, drains', to: '/report/grievance', code: '01' },
    { label: 'CleanSpot', desc: 'Garbage & illegal dumping', to: '/report/cleanspot', code: '02' },
    { label: 'SafeReport', desc: 'Crime & bribery (private)', to: '/report/safereport', code: '03' },
    { label: 'Alerts & Notices', desc: 'Ward advisories & outages', to: '/alerts', code: '04' },
    { label: 'Green Corridor', desc: 'Live ambulance give-way alerts', to: '/corridor', code: '05' },
    ...(user?.role === 'ambulance_driver'
      ? [{ label: 'Driver Mode', desc: 'Assigned ambulance route', to: '/driver', code: '06' }]
      : []),
  ];

  // Cmd/Ctrl+K shortcut for quick search
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuery('');
        setResults({ reports: [], alerts: [] });
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen || !query.trim()) {
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const [repRes, altRes] = await Promise.all([
          user
            ? api.get('/api/reports', { params: { mine: 'true', q: query.trim(), limit: 5 } })
            : Promise.resolve({ data: { reports: [] } }),
          api.get('/api/alerts'),
        ]);
        const qLower = query.toLowerCase();
        setResults({
          reports: repRes.data.reports || [],
          alerts: (altRes.data.alerts || [])
            .filter(
              (a) =>
                a.title.toLowerCase().includes(qLower) || a.body.toLowerCase().includes(qLower)
            )
            .slice(0, 4),
        });
      } catch {
        // offline search gracefully shows services only
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, searchOpen, user]);

  const filteredServices = serviceItems.filter(
    (s) =>
      !query.trim() ||
      s.label.toLowerCase().includes(query.toLowerCase()) ||
      s.desc.toLowerCase().includes(query.toLowerCase())
  );

  const isOfficial = user && OFFICIAL_ROLES.includes(user.role);

  return (
    <div className="min-h-[100svh] flex flex-col bg-bg text-text">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Offline Banner */}
      {!isOnline && (
        <div
          className="bg-warning-soft border-b border-warning-border text-warning-text px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
          role="status"
          aria-live="polite"
        >
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{STRINGS.offline.banner}</span>
        </div>
      )}

      {/* Queued Offline Sync Strip */}
      {isOnline && queuedCount > 0 && (
        <div className="bg-primary-soft border-b border-primary-soft-border text-primary px-4 py-2 text-xs font-medium flex items-center justify-center gap-3">
          <span>{queuedCount} queued report(s) waiting to send.</span>
          <button
            type="button"
            onClick={syncOfflineQueue}
            className="underline font-bold cursor-pointer hover:text-[#0F1F33]"
          >
            Send now
          </button>
        </div>
      )}

      {/* Translucent Hairline Sticky Header */}
      <header className="sticky top-0 z-30 bg-bg/90 backdrop-blur-md border-b border-border">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="shrink-0 no-underline rounded-lg" aria-label="CityEase Home">
            <BrandMark size={32} showText subtitle="Citizen Portal" />
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResults({ reports: [], alerts: [] });
                setSearchOpen(true);
              }}
              aria-label="Search services, reports, and alerts"
              className="inline-flex items-center gap-2 px-3 h-10 rounded-xl border border-border bg-white hover:border-border-strong text-[13px] text-muted cursor-pointer shadow-[0_1px_2px_rgba(20,23,29,0.03)] transition-colors"
            >
              <Search className="w-4 h-4 shrink-0 text-muted" aria-hidden="true" />
              <span className="hidden sm:inline font-medium">Search…</span>
              <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded-md bg-surface-muted text-[10px] font-mono font-semibold text-muted border border-[#DFDBD0]">
                ⌘K
              </kbd>
            </button>

            {isOfficial && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-primary-soft border border-primary-soft-border text-primary text-xs font-semibold hover:bg-[#DCE6F0] no-underline transition-colors"
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Console</span>
              </Link>
            )}

            {!user && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl bg-primary text-white text-[13px] font-semibold hover:bg-primary-hover cursor-pointer shadow-[0_1px_2px_rgba(22,43,68,0.22)] transition-colors"
              >
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-3xl mx-auto px-4 pt-5 pb-28 outline-none"
      >
        <Outlet />
      </main>

      {/* Live Toast */}
      {toast && (
        <div
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl shadow-[0_14px_32px_-8px_rgba(20,23,29,0.25)] text-[13px] font-semibold max-w-[90vw] inline-flex items-center gap-2 border ${
            toast.tone === 'emergency'
              ? 'bg-emergency text-white border-[#A22429]'
              : toast.tone === 'warning'
              ? 'bg-[#7A4F02] text-white border-[#5D3C01]'
              : 'bg-primary text-white border-[#0F1F33]'
          }`}
          role="status"
          aria-live="polite"
        >
          {toast.tone === 'emergency' || toast.tone === 'warning' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#46C1AC]" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Refined Mobile-First Bottom Navigation */}
      <nav
        aria-label="Primary"
        className="fixed bottom-0 inset-x-0 z-30 bg-white/92 backdrop-blur-md border-t border-border pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="max-w-3xl mx-auto grid grid-cols-4 h-16 m-0 px-2 list-none">
          {[
            { to: '/', label: STRINGS.nav.home, icon: Home, end: true },
            { to: '/reports', label: STRINGS.nav.reports, icon: FileText },
            { to: '/alerts', label: STRINGS.nav.alerts, icon: Bell },
            { to: '/profile', label: STRINGS.nav.profile, icon: User },
          ].map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="flex">
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center w-full h-full gap-0.5 text-[11px] font-semibold no-underline transition-colors ${
                    isActive ? 'text-primary' : 'text-muted hover:text-text'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      aria-hidden="true"
                      className={`absolute top-0 inset-x-5 h-[2.5px] rounded-b-full transition-opacity ${
                        isActive ? 'bg-primary opacity-100' : 'opacity-0'
                      }`}
                    />
                    <span
                      className={`inline-flex items-center justify-center px-3.5 py-1 rounded-full transition-colors ${
                        isActive ? 'bg-surface-muted' : ''
                      }`}
                    >
                      <Icon
                        className={`w-[19px] h-[19px] ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="leading-none">{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Global Search / Command Dialog */}
      <NativeDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Search CityEase"
        titleId="global-search-title"
        maxWidth="max-w-md"
      >
        <search>
          <div className="relative mb-4">
            <Search
              className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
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
              className="control-input pl-10"
            />
          </div>
        </search>

        <div className="space-y-4">
          <div>
            <h2 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted mb-2 m-0">
              Services
            </h2>
            <div className="space-y-1">
              {filteredServices.map((s) => (
                <button
                  key={s.to}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate(s.to);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-surface-muted flex items-center justify-between gap-3 cursor-pointer transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-[11px] font-mono font-semibold text-muted bg-bg border border-border px-1.5 py-0.5 rounded-md shrink-0">
                      {s.code}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-text truncate">{s.label}</div>
                      <div className="text-xs text-muted truncate">{s.desc}</div>
                    </div>
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-[#8A877E] group-hover:text-primary shrink-0 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>

          {results.reports.length > 0 && (
            <div>
              <h2 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted mb-2 m-0">
                My Reports
              </h2>
              <div className="space-y-1">
                {results.reports.map((r) => (
                  <button
                    key={r._id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/reports/${r._id}`);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-surface-muted cursor-pointer transition-colors"
                  >
                    <div className="text-xs font-mono font-semibold text-accent-text tabular-nums">
                      #{r.trackingId}
                    </div>
                    <div className="text-sm font-medium text-text truncate">{r.title}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.alerts.length > 0 && (
            <div>
              <h2 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted mb-2 m-0">
                Active Alerts
              </h2>
              <div className="space-y-1">
                {results.alerts.map((a) => (
                  <button
                    key={a._id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate('/alerts');
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-surface-muted cursor-pointer transition-colors"
                  >
                    <div className="text-sm font-medium text-text">{a.title}</div>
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
