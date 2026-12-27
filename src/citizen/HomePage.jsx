import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  BrushCleaning,
  ShieldAlert,
  Megaphone,
  Ambulance,
  ArrowRight,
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

  return (
    <div className="space-y-5">
      <h1 className="visually-hidden">CityEase Citizen Home</h1>

      {/* Compact Alert / Emergency Row */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {topAlert ? (
          <p className="text-sm leading-snug text-[#52606D] m-0">
            <span className="font-semibold text-[#17202A]">{user?.ward || CITY_CENTER.name} Update:</span>{' '}
            {topAlert.title}
          </p>
        ) : (
          <div />
        )}
        <Call112Button compact className="shrink-0 self-end sm:self-center" />
      </section>

      {/* Driver Mode Banner (only for ambulance drivers) */}
      {user?.role === 'ambulance_driver' && (
        <Link
          to="/driver"
          className="bento-tile flex items-center justify-between p-4 rounded-2xl bg-[#151618] text-white no-underline"
        >
          <div className="flex items-center gap-3">
            <Navigation className="w-5 h-5 text-[#4F7566]" aria-hidden="true" />
            <div>
              <div className="font-semibold text-sm">Ambulance Driver Mode</div>
              <div className="text-xs text-white/75">Open your assigned Green Corridor route</div>
            </div>
          </div>
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </Link>
      )}

      {/* Editorial Bento Service Grid */}
      <section aria-label="Citizen services" className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          {/* 01 / Report Grievance — Tall Terracotta Card */}
          <Link
            to="/report/grievance"
            className="bento-tile row-span-2 rounded-2xl bg-[#BA5E3E] text-white p-5 flex flex-col justify-between min-h-[296px] no-underline shadow-[0_1px_2px_rgba(21,22,24,0.08)]"
          >
            <div className="flex justify-start">
              <Plus className="w-10 h-10 stroke-[1.4] text-white/95" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <div className="text-[13px] font-mono text-white/80 tracking-wide">01 /</div>
              <div className="text-[22px] font-semibold leading-[1.15] tracking-tight">
                Report
                <br />
                Grievance
              </div>
              <p className="text-[12.5px] leading-snug text-white/85 m-0 pt-0.5">
                File municipal issues directly
              </p>
            </div>
          </Link>

          {/* 02 / CleanSpot — Muted Sage Green Card */}
          <Link
            to="/report/cleanspot"
            className="bento-tile rounded-2xl bg-[#4F7566] text-white p-4 flex flex-col justify-between min-h-[142px] no-underline shadow-[0_1px_2px_rgba(21,22,24,0.08)]"
          >
            <div className="flex justify-end">
              <BrushCleaning className="w-9 h-9 stroke-[1.5] text-white/95" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="text-[12px] font-mono text-white/80 tracking-wide">02 /</div>
              <div className="text-[18px] font-semibold leading-tight tracking-tight">CleanSpot</div>
              <p className="text-[12px] leading-snug text-white/85 m-0">Report waste & litter</p>
            </div>
          </Link>

          {/* 03 / SafeReport — Deep Civic Navy Card */}
          <Link
            to="/report/safereport"
            className="bento-tile rounded-2xl bg-[#1C294A] text-white p-4 flex flex-col justify-between min-h-[142px] no-underline shadow-[0_1px_2px_rgba(21,22,24,0.08)]"
          >
            <div className="flex justify-end">
              <ShieldAlert className="w-9 h-9 stroke-[1.5] text-white/95" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="text-[12px] font-mono text-white/80 tracking-wide">03 /</div>
              <div className="text-[18px] font-semibold leading-tight tracking-tight">SafeReport</div>
              <p className="text-[12px] leading-snug text-white/85 m-0">Crime & bribery (private)</p>
            </div>
          </Link>
        </div>

        {/* 04 / Alerts & Notices — Full-width Warm Stone Card */}
        <Link
          to="/alerts"
          className="bento-tile rounded-2xl bg-[#EAE5D9] text-[#151618] px-5 py-4 flex items-center justify-between gap-4 no-underline"
        >
          <div className="space-y-0.5">
            <div className="text-[12.5px] font-mono text-[#5C5952] tracking-wide">04 /</div>
            <div className="text-[18px] font-semibold tracking-tight leading-tight">
              Alerts & Notices
            </div>
            <div className="text-[12.5px] text-[#4E4A42]">
              {alertCount > 0
                ? `${alertCount} active ${alertCount === 1 ? 'ward notice' : 'ward notices'}`
                : 'No active notices right now'}
            </div>
          </div>
          <Megaphone className="w-10 h-10 stroke-[1.4] text-[#151618] shrink-0" aria-hidden="true" />
        </Link>

        {/* Compact 05 / Green Corridor Row */}
        <Link
          to="/corridor"
          className="bento-tile rounded-xl border border-[#DFDBD0] bg-[#FAF9F5] px-4 py-3 flex items-center justify-between gap-3 no-underline"
        >
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono text-[#5C5952]">05 /</span>
            <span className="text-sm font-semibold text-[#151618]">Green Corridor</span>
            <span className="text-xs text-[#5C5952] hidden sm:inline">Live ambulance give-way alerts</span>
          </div>
          <Ambulance className="w-5 h-5 stroke-[1.6] text-[#151618] shrink-0" aria-hidden="true" />
        </Link>
      </section>

      {/* Perforated Ticket-Style Reports Section */}
      <section aria-labelledby="recent-reports-heading" className="space-y-3 pt-1">
        <div className="flex items-baseline justify-between">
          <h2 id="recent-reports-heading" className="text-[16px] font-semibold text-[#151618] m-0">
            Reports
          </h2>
          {user && (
            <Link to="/reports" className="text-xs font-medium text-[#5C5952] hover:text-[#151618] underline">
              View all
            </Link>
          )}
        </div>

        {!user ? (
          <div className="ticket-card px-5 py-4 flex items-center justify-between gap-3 overflow-hidden">
            <div className="min-w-0">
              <div className="text-xs font-mono font-semibold text-[#5C5952]">#TRACK-ID</div>
              <div className="text-sm font-medium text-[#151618] mt-0.5">
                Sign in to track your civic reports
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-3.5 py-2 rounded-full bg-[#151618] text-white text-xs font-semibold hover:bg-[#2A2C30] cursor-pointer shrink-0"
            >
              Sign in
            </button>
          </div>
        ) : loading ? (
          <div className="ticket-card h-[72px] animate-pulse" />
        ) : reports.length === 0 ? (
          <div className="ticket-card px-5 py-4 text-sm text-[#5C5952]">
            No reports yet. Tap <strong>01 / Report Grievance</strong> above to submit one.
          </div>
        ) : (
          <div className="space-y-2.5 overflow-x-clip px-1">
            {reports.map((r) => (
              <Link
                key={r._id}
                to={`/reports/${r._id}`}
                className="ticket-card px-5 py-3.5 flex items-center justify-between gap-3 no-underline"
              >
                <div className="min-w-0">
                  <div className="text-[14px] font-bold font-mono text-[#151618] tracking-tight">
                    #{r.trackingId}
                  </div>
                  <div className="text-[13px] text-[#3D3A34] truncate mt-0.5">{r.title}</div>
                </div>
                <StatusBadge status={r.status} />
              </Link>
            ))}
          </div>
        )}
      </section>

      <p className="text-[11px] text-[#5C5952] text-center pt-1">
        {STRINGS.emergencyDisclaimer}
      </p>
    </div>
  );
}
