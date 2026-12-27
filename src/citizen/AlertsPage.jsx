import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Zap, CloudRain, Ambulance, FileText, Info } from 'lucide-react';
import { Card, SeverityBadge, EmptyState, LoadingState, ErrorBanner } from '../shared/components/UI';
import api from '../api/client';

const TYPE_ICONS = {
  power: Zap,
  weather: CloudRain,
  corridor: Ambulance,
  report: FileText,
  civic: Info,
};

export default function AlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = filter === 'all' ? {} : { type: filter };
      const { data } = await api.get('/api/alerts', { params });
      setAlerts(data.alerts || []);
    } catch {
      setError('Could not load alerts right now.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    document.title = 'Alerts | CityEase';
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#0B3D5C]">Alerts Inbox</h1>
        <p className="text-xs text-[#52606D]">Power shutdowns, weather advisories, Green Corridors, and report updates.</p>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { key: 'all', label: 'All' },
          { key: 'power', label: 'Power' },
          { key: 'weather', label: 'Weather' },
          { key: 'corridor', label: 'Corridor' },
          { key: 'report', label: 'Report Updates' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key)}
            className={`px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-medium shrink-0 cursor-pointer border transition-colors ${
              filter === t.key
                ? 'bg-[#0B3D5C] text-white border-[#0B3D5C]'
                : 'bg-white text-[#52606D] border-[#E2E8F0] hover:border-[#0B3D5C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingState label="Loading alerts..." />
      ) : alerts.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="All clear"
          description="There are no active alerts matching this filter."
        />
      ) : (
        <div className="space-y-2.5">
          {alerts.map((a) => {
            const Icon = TYPE_ICONS[a.type] || Bell;
            const isEmergency = a.severity === 'emergency';
            return (
              <Card
                key={a._id}
                className={`p-4 space-y-1.5 ${
                  isEmergency ? 'border-[#F2B8BA] bg-[#FFF8F8]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isEmergency
                          ? 'text-[#D64045]'
                          : a.severity === 'warning'
                          ? 'text-[#E8A317]'
                          : 'text-[#0B3D5C]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-[#17202A]">{a.title}</span>
                  </div>
                  <SeverityBadge severity={a.severity} />
                </div>
                <p className="text-sm text-[#52606D]">{a.body}</p>
                <div className="flex items-center justify-between text-[11px] text-[#52606D] pt-1">
                  <span>{new Date(a.createdAt).toLocaleString()}</span>
                  {a.relatedReportId && (
                    <Link to={`/reports/${a.relatedReportId}`} className="font-semibold text-[#0B3D5C] hover:underline">
                      Open report
                    </Link>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
