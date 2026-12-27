import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  FolderOpen,
  CheckCircle2,
  Clock,
  AlertTriangle,
  CloudRain,
  Ambulance,
  Sparkles,
  RefreshCw,
  ArrowRight,
  CornerDownRight,
  Copy,
  Check,
  BrushCleaning,
  ShieldAlert,
  FileWarning,
  Banknote,
} from 'lucide-react';
import { Card, PageHeader, StatusBadge, LoadingState, ErrorBanner } from '../shared/components/UI';
import { REPORT_TYPE_META } from '../shared/constants';
import { useTheme } from '../context/ThemeContext';
import api from '../api/client';

const PRIORITY_STYLE = {
  critical: { badge: 'bg-emergency-soft text-emergency-text border-emergency-border', bar: 'bg-emergency' },
  high: { badge: 'bg-warning-soft text-warning-text border-warning-border', bar: 'bg-warning' },
  medium: { badge: 'bg-primary-soft text-primary border-primary-soft-border', bar: 'bg-primary' },
  low: { badge: 'bg-accent-soft text-accent-text border-accent-soft-border', bar: 'bg-accent' },
};

const TYPE_ICON = {
  grievance: FileWarning,
  garbage: BrushCleaning,
  crime: ShieldAlert,
  bribery: Banknote,
};

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: '12px',
  boxShadow: '0 10px 24px -6px rgba(0, 0, 0, 0.14)',
  fontSize: '12px',
  color: 'var(--text)',
};

export default function OverviewPage() {
  const { paletteMeta } = useTheme();
  const [data, setData] = useState(null);
  const [weather, setWeather] = useState(null);
  const [aiBrief, setAiBrief] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const refreshAiBrief = () => {
    setAiLoading(true);
    api
      .get('/api/admin/ai-priorities')
      .then(({ data: ai }) => setAiBrief(ai))
      .catch(() => {})
      .finally(() => setAiLoading(false));
  };

  useEffect(() => {
    document.title = 'Overview | CityEase Admin';
    Promise.all([
      api.get('/api/admin/overview'),
      api.get('/api/admin/weather'),
      api.get('/api/admin/ai-priorities'),
    ])
      .then(([ov, wx, ai]) => {
        setData(ov.data);
        setWeather(wx.data.weather);
        setAiBrief(ai.data);
      })
      .catch((err) => setError(err.response?.data?.error || 'Could not load overview metrics.'))
      .finally(() => setLoading(false));
  }, []);

  const handleCopy = (trackingId) => {
    navigator.clipboard?.writeText(trackingId).catch(() => {});
    setCopiedId(trackingId);
    setTimeout(() => setCopiedId((prev) => (prev === trackingId ? '' : prev)), 1500);
  };

  // Corbel-style 30-day activity density heatmap tiles derived from real trend data
  const heatmapDays = useMemo(() => {
    const map = new Map((data?.trend || []).map((t) => [t.fullDate, t.total]));
    const today = new Date();
    const days = [];
    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      days.push({
        iso,
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        count: map.get(iso) || 0,
      });
    }
    const max = Math.max(1, ...days.map((d) => d.count));
    return days.map((d) => {
      const ratio = d.count / max;
      const level = d.count === 0 ? 0 : ratio < 0.34 ? 1 : ratio < 0.67 ? 2 : ratio < 0.9 ? 3 : 4;
      return { ...d, level };
    });
  }, [data]);

  if (loading) return <LoadingState label="Loading dashboard metrics..." />;
  if (error) return <ErrorBanner message={error} />;
  if (!data) return null;

  const { kpis, trend, byType, recentActivity } = data;
  const totalReports = kpis.open + kpis.resolved + (kpis.rejected || 0);
  const resolutionRate = totalReports > 0 ? Math.round((kpis.resolved / totalReports) * 100) : 0;
  const slaTarget = 85;

  const kpiCards = [
    { label: 'Open Reports', value: kpis.open, hint: 'Active civic queue', icon: FolderOpen },
    { label: 'Resolved', value: kpis.resolved, hint: `${resolutionRate}% closure rate`, icon: CheckCircle2 },
    { label: 'Avg Resolution', value: `${kpis.avgResolutionHours} h`, hint: 'Mean time to close', icon: Clock },
    {
      label: 'Overdue / Escalated',
      value: kpis.overdue,
      hint: kpis.overdue > 0 ? 'Requires attention' : 'All within SLA',
      icon: AlertTriangle,
      warn: kpis.overdue > 0,
    },
  ];

  const heatTone = [
    'bg-surface-muted border-border/60',
    'bg-primary/20 border-primary/15',
    'bg-primary/45 border-primary/20',
    'bg-primary/72 border-primary/30',
    'bg-primary border-primary',
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Command Center"
        title="Overview"
        description="Live civic operations scoped to your department permissions."
        action={
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            {weather && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface border border-border shadow-[0_1px_2px_rgba(0,0,0,0.03)] text-text tabular-nums">
                <CloudRain className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                {weather.temperatureC}°C · {weather.condition}
              </span>
            )}
            <Link
              to="/admin/corridors"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface border border-border hover:border-border-strong shadow-[0_1px_2px_rgba(0,0,0,0.03)] text-text no-underline transition-colors tabular-nums"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  kpis.activeCorridors > 0 ? 'bg-emergency live-dot' : 'bg-[#10B981]'
                }`}
                aria-hidden="true"
              />
              <Ambulance className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
              {kpis.activeCorridors} Active Corridor(s)
            </Link>
          </div>
        }
      />

      {/* Corbel-style Clean KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {kpiCards.map(({ label, value, hint, icon: Icon, warn }) => (
          <Card key={label} className="p-4 sm:p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-medium text-muted truncate">{label}</div>
              <div className="font-display text-2xl sm:text-[30px] font-bold tracking-[-0.03em] text-text tabular-nums mt-1.5 leading-none">
                {value}
              </div>
              <div className={`text-[11px] mt-2 font-medium ${warn ? 'text-warning-text' : 'text-muted'}`}>
                {hint}
              </div>
            </div>
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                warn
                  ? 'bg-warning-soft border-warning-border text-warning-text'
                  : 'bg-surface-muted border-border text-primary'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
            </div>
          </Card>
        ))}
      </div>

      {/* Corbel Signature Row: Goal Gauge + 30-Day Activity Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Goal Gauge (native <progress> ring per Modern Web Guidance) */}
        <Card className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-text m-0">Resolution Goal</h2>
              <p className="text-xs text-muted m-0 mt-0.5 tabular-nums">Target: {slaTarget}% SLA</p>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono font-semibold border tabular-nums ${
                resolutionRate >= slaTarget
                  ? 'bg-success-soft text-success-text border-success-border'
                  : 'bg-primary-soft text-primary border-primary-soft-border'
              }`}
            >
              {resolutionRate >= slaTarget ? 'On Track' : `${slaTarget - resolutionRate}% to goal`}
            </span>
          </div>

          <div className="flex justify-center py-1">
            <div className="progress-ring-wrapper">
              <progress
                className="progress-ring"
                value={resolutionRate}
                max={100}
                aria-label="Resolution goal completion"
                aria-valuetext={`${resolutionRate}% resolved (${kpis.resolved} of ${totalReports})`}
                style={{ '--ring-value': resolutionRate, '--fill-color': 'var(--primary)' }}
              />
              <div className="absolute flex flex-col items-center text-center" aria-hidden="true">
                <span className="font-display text-3xl font-bold tracking-tight text-text tabular-nums leading-none">
                  {resolutionRate}%
                </span>
                <span className="text-[11px] font-mono text-muted mt-1 tabular-nums">
                  {kpis.resolved}/{totalReports}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border text-center text-[11px] tabular-nums">
            <div>
              <div className="text-muted">Open</div>
              <div className="font-mono font-bold text-text mt-0.5">{kpis.open}</div>
            </div>
            <div>
              <div className="text-muted">Resolved</div>
              <div className="font-mono font-bold text-text mt-0.5">{kpis.resolved}</div>
            </div>
            <div>
              <div className="text-muted">Overdue</div>
              <div className={`font-mono font-bold mt-0.5 ${kpis.overdue > 0 ? 'text-warning-text' : 'text-text'}`}>
                {kpis.overdue}
              </div>
            </div>
          </div>
        </Card>

        {/* Corbel 30-Day Report Density Heatmap */}
        <Card className="p-5 lg:col-span-2 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-text m-0">Report Activity Heatmap</h2>
              <p className="text-xs text-muted m-0 mt-0.5">Daily intake volume over the last 30 days</p>
            </div>
            <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-muted">
              <span>Less</span>
              {heatTone.map((cls, i) => (
                <span key={i} className={`w-3 h-3 rounded-[3px] border ${cls}`} aria-hidden="true" />
              ))}
              <span>More</span>
            </div>
          </div>

          <div className="grid grid-cols-10 gap-2 sm:gap-2.5">
            {heatmapDays.map((day) => (
              <div
                key={day.iso}
                title={`${day.label}: ${day.count} report(s)`}
                aria-label={`${day.label}: ${day.count} reports`}
                className={`aspect-square rounded-lg border transition-transform hover:scale-105 flex items-center justify-center ${heatTone[day.level]}`}
              >
                <span
                  className={`text-[10px] font-mono font-semibold tabular-nums ${
                    day.level >= 3 ? 'text-white' : 'text-text/75'
                  }`}
                >
                  {day.count > 0 ? day.count : ''}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-muted pt-2 border-t border-border tabular-nums">
            <span>{heatmapDays[0]?.label}</span>
            <span>
              Total 30d: <strong className="text-text">{heatmapDays.reduce((a, b) => a + b.count, 0)}</strong> reports
            </span>
            <span>{heatmapDays[heatmapDays.length - 1]?.label}</span>
          </div>
        </Card>
      </div>

      {/* Charts synced live to Corbel palette */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-text m-0">30-Day Report Trend</h2>
            <div className="flex items-center gap-3 text-[11px] font-medium text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: paletteMeta.chartPrimary }}
                  aria-hidden="true"
                />
                Submitted
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: paletteMeta.chartAccent }}
                  aria-hidden="true"
                />
                Resolved
              </span>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="cityeasePrimaryGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={paletteMeta.chartPrimary} stopOpacity={0.18} />
                    <stop offset="95%" stopColor={paletteMeta.chartPrimary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} allowDecimals={false} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Submitted"
                  stroke={paletteMeta.chartPrimary}
                  fill="url(#cityeasePrimaryGrad)"
                  strokeWidth={2.25}
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke={paletteMeta.chartAccent}
                  fill="transparent"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-bold text-text mb-4 m-0">By Category</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byType.map((b) => ({
                  name: REPORT_TYPE_META[b.type]?.label || b.type,
                  count: b.count,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} allowDecimals={false} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Reports" fill={paletteMeta.chartPrimary} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* AI Priority Recommendations */}
      {aiBrief && (
        <Card className="p-5 editorial-grid-bg">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-text m-0">AI Priority Recommendations</h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider bg-surface border border-border text-text">
                    {aiBrief.engine === 'gemini-2.0-flash' ? 'Gemini AI' : 'Live Analysis'}
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] text-muted mt-0.5 max-w-3xl leading-relaxed m-0">
                  {aiBrief.summary}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={refreshAiBrief}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-xl border border-border bg-surface hover:border-border-strong text-xs font-semibold text-text cursor-pointer disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {aiBrief.recommendations.map((rec) => {
              const style = PRIORITY_STYLE[rec.priority] || PRIORITY_STYLE.medium;
              return (
                <div key={rec.id} className="surface-card-interactive rounded-xl p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wide border tabular-nums ${style.badge}`}>
                        {rec.priority} · {rec.score}/100
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-muted tabular-nums">
                        {rec.metric}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${Math.min(100, Math.max(0, rec.score))}%` }} />
                    </div>
                    <div>
                      <div className="text-[10.5px] font-mono font-semibold text-muted uppercase tracking-wider">
                        {rec.category}
                      </div>
                      <h3 className="text-sm font-bold text-text leading-snug mt-0.5 m-0">{rec.title}</h3>
                      <p className="text-xs text-muted mt-1 leading-relaxed m-0">{rec.action}</p>
                    </div>
                  </div>
                  <Link to={rec.link} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline no-underline pt-1">
                    {rec.linkLabel}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Dub-style Recent Activity Short-Link Feed */}
      <section aria-labelledby="recent-activity-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="recent-activity-heading" className="text-sm font-bold text-text m-0">
            Recent Reports
          </h2>
          <Link to="/admin/reports" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline no-underline">
            View all reports
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="dub-list">
          {recentActivity.map((r) => {
            const Icon = TYPE_ICON[r.type] || FileWarning;
            const isClosed = r.status === 'resolved' || r.status === 'rejected';
            const copied = copiedId === r.trackingId;
            return (
              <div
                key={r._id}
                className={`dub-row px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                  isClosed ? 'dub-row-closed' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-full bg-surface-muted border border-border flex items-center justify-center shrink-0 text-primary">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link
                        to="/admin/reports"
                        className={`font-mono text-[13px] font-bold tabular-nums no-underline truncate ${
                          isClosed ? 'dub-struck' : 'text-text hover:underline'
                        }`}
                      >
                        cityease/{r.trackingId}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleCopy(r.trackingId)}
                        aria-label={`Copy tracking ID ${r.trackingId}`}
                        className="w-6 h-6 rounded-full hover:bg-surface-muted flex items-center justify-center text-muted hover:text-text cursor-pointer shrink-0 transition-colors"
                      >
                        {copied ? <Check className="w-3 h-3 text-[#10B981]" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted min-w-0 mt-0.5">
                      <CornerDownRight className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
                      <span className="truncate">{r.title}</span>
                      <span className="hidden md:inline shrink-0 text-border-strong">·</span>
                      <span className="hidden md:inline truncate shrink-0">{r.departmentId?.name || 'Pending'}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-auto">
                  <span className="px-2 py-0.5 rounded-md border border-border bg-surface-subtle text-[11px] font-mono text-muted tabular-nums whitespace-nowrap">
                    {new Date(r.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </span>
                  <StatusBadge status={r.status} />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
