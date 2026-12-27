import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  BrushCleaning,
  ShieldAlert,
  Megaphone,
  Ambulance,
  ArrowRight,
  ArrowUpRight,
  Navigation,
} from 'lucide-react';
import { StatusBadge, Call112Button } from '../shared/components/UI';
import { useAuth } from '../context/AuthContext';
import { STRINGS } from '../shared/strings';
import { CITY_CENTER } from '../shared/constants';
import api from '../api/client';

export default function HomePage() {
  const { user, setAuthModalOpen } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Home | CityEase';
    let mounted = true;
    async function load() {
      try {
        const [altRes, repRes] = await Promise.all([
          api.get('/api/alerts'),
          user
            ? api.get('/api/reports', { params: { mine: 'true', limit: 3 } })
            : Promise.resolve({ data: { reports: [] } }),
        ]);
        if (!mounted) return;
        setAlerts(altRes.data.alerts || []);
        setReports(repRes.data.reports || []);
      } catch {
        // gracefully degrade offline
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [user]);

  const topAlert = alerts[0];
  const alertCount = alerts.length;
  const wardLabel = user?.ward || CITY_CENTER.name;

  return (
    <div className="space-y-6">
      {/* Editorial Greeting / Live Status Header */}
      <section className="animate-enter flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-2 text-[11.5px] font-mono font-medium text-muted">
            <span className="w-2 h-2 rounded-full bg-[#10B981] live-dot shrink-0" aria-hidden="true" />
            <span>{wardLabel} Civic Network</span>
          </div>
          <h1 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.025em] text-text leading-[1.15] m-0">
            {user?.name ? `Hello, ${user.name.split(' ')[0]}` : 'Citizen Services'}
          </h1>
          {topAlert && (
            <Link
              to="/alerts"
              className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-text no-underline max-w-full"
            >
              <span className="font-semibold text-primary shrink-0">Update:</span>
              <span className="truncate">{topAlert.title}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </Link>
          )}
        </div>
        <Call112Button compact className="shrink-0 self-start sm:self-auto" />
      </section>

      {/* Driver Mode Banner (only for ambulance drivers) */}
      {user?.role === 'ambulance_driver' && (
        <Link
          to="/driver"
          className="bento-tile flex items-center justify-between p-4 rounded-2xl bg-[#14171D] text-white no-underline shadow-[0_6px_16px_-6px_rgba(20,23,29,0.28)]"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <Navigation className="w-5 h-5 text-[#46C1AC]" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display font-bold text-sm">Ambulance Driver Mode</div>
              <div className="text-xs text-white/80">Open your assigned Green Corridor route</div>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
        </Link>
      )}

      {/* Editorial Bento Service Grid */}
      <section aria-label="Citizen services" className="animate-enter-delay-1 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          {/* 01 / Report Grievance */}
          <Link
            to="/report/grievance"
            className="bento-tile group row-span-2 rounded-2xl bg-tile-1 text-white p-5 flex flex-col justify-between min-h-[304px] no-underline shadow-[0_2px_8px_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.12)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-white/10 blur-2xl"
            />
            <div className="relative flex items-start justify-between">
              <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center">
                <Plus className="w-6 h-6 stroke-[2]" aria-hidden="true" />
              </div>
              <ArrowUpRight
                className="w-5 h-5 text-white/75 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                aria-hidden="true"
              />
            </div>
            <div className="relative space-y-1.5">
              <div className="text-[12px] font-mono font-medium text-white/85 tracking-wide">01 /</div>
              <div className="font-display text-[22px] sm:text-[24px] font-bold leading-[1.12] tracking-[-0.02em]">
                Report
                <br />
                Grievance
              </div>
              <p className="text-[12.5px] leading-snug text-white/90 m-0 pt-0.5">
                Roads, lights, water &amp; drains
              </p>
            </div>
          </Link>

          {/* 02 / CleanSpot */}
          <Link
            to="/report/cleanspot"
            className="bento-tile group rounded-2xl bg-tile-2 text-white p-4 sm:p-5 flex flex-col justify-between min-h-[146px] no-underline shadow-[0_2px_8px_rgba(0,0,0,0.14),inset_0_1px_0_rgba(255,255,255,0.12)]"
          >
            <div className="flex items-start justify-between">
              <span className="text-[11.5px] font-mono font-medium text-white/85 tracking-wide">02 /</span>
              <div className="w-9 h-9 rounded-xl bg-white/14 border border-white/18 flex items-center justify-center">
                <BrushCleaning className="w-5 h-5 stroke-[1.8]" aria-hidden="true" />
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="font-display text-[17.5px] sm:text-[18.5px] font-bold leading-tight tracking-[-0.015em]">
                CleanSpot
              </div>
              <p className="text-[12px] leading-snug text-white/90 m-0">Report waste &amp; litter</p>
            </div>
          </Link>

          {/* 03 / SafeReport */}
          <Link
            to="/report/safereport"
            className="bento-tile group rounded-2xl bg-tile-3 text-white p-4 sm:p-5 flex flex-col justify-between min-h-[146px] no-underline shadow-[0_2px_8px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.12)]"
          >
            <div className="flex items-start justify-between">
              <span className="text-[11.5px] font-mono font-medium text-white/85 tracking-wide">03 /</span>
              <div className="w-9 h-9 rounded-xl bg-white/12 border border-white/18 flex items-center justify-center">
                <ShieldAlert className="w-5 h-5 stroke-[1.8]" aria-hidden="true" />
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="font-display text-[17.5px] sm:text-[18.5px] font-bold leading-tight tracking-[-0.015em]">
                SafeReport
              </div>
              <p className="text-[12px] leading-snug text-white/90 m-0">Crime &amp; bribery (private)</p>
            </div>
          </Link>
        </div>

        {/* 04 / Alerts & Notices */}
        <Link
          to="/alerts"
          className="bento-tile group rounded-2xl bg-sand text-text px-5 py-4 flex items-center justify-between gap-4 no-underline border border-sand-border"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] font-mono font-semibold text-sand-muted tracking-wide">04 /</span>
              {alertCount > 0 && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary text-white text-[10.5px] font-mono font-semibold tabular-nums">
                  {alertCount} active
                </span>
              )}
            </div>
            <div className="font-display text-[18px] font-bold tracking-[-0.015em] leading-tight">
              Alerts &amp; Notices
            </div>
            <div className="text-[12.5px] text-sand-muted">
              {alertCount > 0
                ? `${alertCount} ${alertCount === 1 ? 'ward notice' : 'ward notices'} published right now`
                : 'No active notices right now'}
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-surface/75 border border-sand-border flex items-center justify-center shrink-0">
            <Megaphone className="w-6 h-6 stroke-[1.7] text-text" aria-hidden="true" />
          </div>
        </Link>

        {/* 05 / Green Corridor Row */}
        <Link
          to="/corridor"
          className="surface-card-interactive rounded-2xl px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 no-underline group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[11px] font-mono font-semibold text-muted bg-surface-muted px-2 py-0.5 rounded-md shrink-0">
              05
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-text leading-tight flex items-center gap-2">
                <span>Green Corridor</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-success-text bg-success-soft border border-success-border px-1.5 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
                  Live
                </span>
              </div>
              <div className="text-xs text-muted truncate">2-minute advance ambulance give-way alerts</div>
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emergency-soft border border-emergency-border text-emergency flex items-center justify-center shrink-0">
            <Ambulance className="w-4.5 h-4.5 stroke-[1.9]" aria-hidden="true" />
          </div>
        </Link>
      </section>

      {/* Perforated Ticket-Style Reports Section */}
      <section aria-labelledby="recent-reports-heading" className="animate-enter-delay-2 space-y-3">
        <div className="flex items-baseline justify-between">
          <h2
            id="recent-reports-heading"
            className="text-[16px] font-bold tracking-[-0.015em] text-[#14171D] m-0"
          >
            Recent Reports
          </h2>
          {user && (
            <Link
              to="/reports"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#162B44] hover:underline no-underline"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        {!user ? (
          <div className="px-1">
            <div className="ticket-card px-5 py-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[11px] font-mono font-bold text-[#525866] tracking-wider">
                  #TRACK-ID
                </div>
                <div className="text-sm font-semibold text-[#14171D] mt-0.5">
                  Sign in to track your civic reports
                </div>
                <div className="text-xs text-[#525866] mt-0.5">
                  Live updates, officer replies &amp; resolution ratings
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2.5 min-h-[40px] rounded-xl bg-[#162B44] text-white text-xs font-semibold hover:bg-[#0F1F33] cursor-pointer shrink-0 transition-colors"
              >
                Sign in
              </button>
            </div>
          </div>
        ) : loading ? (
          <div className="space-y-2.5 px-1">
            <div className="ticket-card h-[72px] animate-pulse" />
            <div className="ticket-card h-[72px] animate-pulse" />
          </div>
        ) : reports.length === 0 ? (
          <div className="px-1">
            <div className="ticket-card px-5 py-4 text-sm text-[#525866]">
              No reports yet. Tap <strong className="text-[#14171D]">01 / Report Grievance</strong> above to submit your first one.
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 px-1">
            {reports.map((r) => {
              const isClosed = r.status === 'resolved' || r.status === 'rejected';
              return (
                <Link
                  key={r._id}
                  to={`/reports/${r._id}`}
                  className="ticket-card px-5 py-3.5 flex items-center justify-between gap-3 no-underline"
                >
                  <div className="min-w-0">
                    <div className={`text-[13px] font-bold font-mono tabular-nums tracking-tight ${isClosed ? 'dub-struck' : 'text-primary'}`}>
                      cityease/{r.trackingId}
                    </div>
                    <div className={`text-[13.5px] font-medium truncate mt-0.5 ${isClosed ? 'line-through text-muted' : 'text-text'}`}>
                      {r.title}
                    </div>
                  </div>
                  <StatusBadge status={r.status} />
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <p className="text-[11.5px] text-[#525866] text-center pt-1 leading-relaxed">
        {STRINGS.emergencyDisclaimer}
      </p>
    </div>
  );
}
