import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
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
} from 'lucide-react';
import { Card, StatusBadge, LoadingState, ErrorBanner } from '../shared/components/UI';
import { REPORT_TYPE_META } from '../shared/constants';
import api from '../api/client';

const PRIORITY_STYLE = {
  critical: { badge: 'bg-[#FCEBEC] text-[#B83236] border-[#F2B8BA]', bar: 'bg-[#D64045]' },
  high: { badge: 'bg-[#FDF5E3] text-[#8C5E04] border-[#F2D99C]', bar: 'bg-[#E8A317]' },
  medium: { badge: 'bg-[#EBF2F6] text-[#0B3D5C] border-[#C8DCE8]', bar: 'bg-[#0B3D5C]' },
  low: { badge: 'bg-[#E6F6F3] text-[#0B6E5F] border-[#9ADACD]', bar: 'bg-[#0F9D8A]' },
};

export default function OverviewPage() {
  const [data, setData] = useState(null);
  const [weather, setWeather] = useState(null);
  const [aiBrief, setAiBrief] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  if (loading) return <LoadingState label="Loading dashboard metrics..." />;
  if (error) return <ErrorBanner message={error} />;
  if (!data) return null;

  const { kpis, trend, byType, recentActivity } = data;

  const kpiCards = [
    { label: 'Open Reports', value: kpis.open, icon: FolderOpen, color: 'text-[#0B3D5C] bg-[#EBF2F6]' },
    { label: 'Resolved', value: kpis.resolved, icon: CheckCircle2, color: 'text-[#0F9D8A] bg-[#E6F6F3]' },
    { label: 'Avg Resolution', value: `${kpis.avgResolutionHours} h`, icon: Clock, color: 'text-[#0B3D5C] bg-[#EBF2F6]' },
    { label: 'Overdue / Escalated', value: kpis.overdue, icon: AlertTriangle, color: kpis.overdue > 0 ? 'text-[#8C5E04] bg-[#FDF5E3]' : 'text-[#52606D] bg-[#F1F5F9]' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B3D5C]">Overview</h1>
          <p className="text-sm text-[#52606D]">Live civic operations scoped to your department permissions.</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {weather && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#17202A]">
              <CloudRain className="w-4 h-4 text-[#0B3D5C]" aria-hidden="true" />
              {weather.temperatureC}°C · {weather.condition}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#17202A]">
            <Ambulance className="w-4 h-4 text-[#0F9D8A]" aria-hidden="true" />
            {kpis.activeCorridors} Active Corridor(s)
          </span>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="p-4 flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-[#52606D]">{label}</div>
              <div className="text-2xl font-bold text-[#17202A] mt-1">{value}</div>
            </div>
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${color}`}>
              <Icon className="w-5 h-5" aria-hidden="true" />
            </div>
          </Card>
        ))}
      </div>

      {/* AI Priority Recommendations */}
      {aiBrief && (
        <Card className="p-5 border-[#C8DCE8] bg-gradient-to-br from-white via-white to-[#F2F7FA]">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#0B3D5C] text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-[#0B3D5C] m-0">AI Priority Recommendations</h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#E6F6F3] text-[#0B6E5F] border border-[#9ADACD]">
                    {aiBrief.engine === 'gemini-2.0-flash' ? 'Gemini AI' : 'Live Analysis'}
                  </span>
                </div>
                <p className="text-xs text-[#52606D] mt-0.5 max-w-3xl leading-relaxed m-0">
                  {aiBrief.summary}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={refreshAiBrief}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#EBF2F6] text-xs font-medium text-[#0B3D5C] cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
            {aiBrief.recommendations.map((rec) => {
              const style = PRIORITY_STYLE[rec.priority] || PRIORITY_STYLE.medium;
              return (
                <div
                  key={rec.id}
                  className="bg-white border border-[#E2E8F0] rounded-lg p-3.5 flex flex-col justify-between gap-2.5 hover:border-[#0B3D5C] transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border ${style.badge}`}>
                        {rec.priority} · {rec.score}/100
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-[#52606D]">
                        {rec.metric}
                      </span>
                    </div>

                    <div className="h-1 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${rec.score}%` }} />
                    </div>

                    <div>
                      <div className="text-[11px] font-medium text-[#52606D] uppercase tracking-wider">
                        {rec.category}
                      </div>
                      <h3 className="text-sm font-semibold text-[#17202A] leading-snug mt-0.5 m-0">
                        {rec.title}
                      </h3>
                      <p className="text-xs text-[#52606D] mt-1 leading-relaxed m-0">
                        {rec.action}
                      </p>
                    </div>
                  </div>

                  <Link
                    to={rec.link}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B3D5C] hover:underline pt-1"
                  >
                    {rec.linkLabel}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-4 lg:col-span-2">
          <h2 className="text-sm font-semibold text-[#17202A] mb-3">30-Day Report Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#52606D' }} />
                <YAxis tick={{ fontSize: 11, fill: '#52606D' }} allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="total" name="Submitted" stroke="#0B3D5C" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#0F9D8A" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <h2 className="text-sm font-semibold text-[#17202A] mb-3">By Category</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byType.map((b) => ({ name: REPORT_TYPE_META[b.type]?.label || b.type, count: b.count }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#52606D' }} />
                <YAxis tick={{ fontSize: 11, fill: '#52606D' }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Reports" fill="#0F9D8A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent Activity Table */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#17202A]">Recent Activity</h2>
          <Link to="/admin/reports" className="text-xs font-semibold text-[#0B3D5C] hover:underline">
            View all reports
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="visually-hidden">Recent civic reports</caption>
            <thead className="bg-[#F8FAFC] text-xs font-semibold text-[#52606D] uppercase tracking-wider border-b border-[#E2E8F0]">
              <tr>
                <th scope="col" className="px-4 py-2.5">Tracking ID</th>
                <th scope="col" className="px-4 py-2.5">Title</th>
                <th scope="col" className="px-4 py-2.5">Type</th>
                <th scope="col" className="px-4 py-2.5">Department</th>
                <th scope="col" className="px-4 py-2.5">Status</th>
                <th scope="col" className="px-4 py-2.5">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {recentActivity.map((r) => (
                <tr key={r._id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-2.5 font-mono text-xs text-[#0F9D8A] font-medium whitespace-nowrap">
                    {r.trackingId}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-[#17202A] max-w-xs truncate">{r.title}</td>
                  <td className="px-4 py-2.5 text-xs text-[#52606D] capitalize">{r.type}</td>
                  <td className="px-4 py-2.5 text-xs text-[#52606D]">{r.departmentId?.name || '—'}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-2.5 text-xs text-[#52606D] whitespace-nowrap">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
