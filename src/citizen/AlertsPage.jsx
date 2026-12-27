import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Zap, CloudRain, Ambulance, FileText, Info, ArrowRight } from 'lucide-react';
import {
  Card,
  PageHeader,
  SeverityBadge,
  EmptyState,
  LoadingState,
  ErrorBanner,
} from '../shared/components/UI';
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
      <PageHeader
        eyebrow="04 / Inbox"
        title="Alerts & Notices"
        description="Power shutdowns, weather advisories, Green Corridors, and report updates."
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter alerts by type">
        {[
          { key: 'all', label: 'All' },
          { key: 'power', label: 'Power' },
          { key: 'weather', label: 'Weather' },
          { key: 'corridor', label: 'Corridor' },
          { key: 'report', label: 'Report Updates' },
        ].map((t) => {
          const active = filter === t.key;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(t.key)}
              className={`px-3.5 py-1.5 min-h-[38px] rounded-full text-xs font-semibold shrink-0 cursor-pointer border transition-colors whitespace-nowrap ${
                active
                  ? 'bg-primary text-white border-primary'
                  : 'bg-white text-muted border-border hover:border-primary hover:text-text'
              }`}
            >
              {t.label}
            </button>
          );
        })}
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
            const isWarning = a.severity === 'warning';
            const iconBox = isEmergency
              ? 'bg-emergency-soft text-emergency border-emergency-border'
              : isWarning
              ? 'bg-warning-soft text-warning-text border-warning-border'
              : 'bg-primary-soft text-primary border-primary-soft-border';
            return (
              <Card
                key={a._id}
                className={`p-4 space-y-2 ${isEmergency ? 'border-emergency-border bg-[#FFFBFB]' : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${iconBox}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <span className="text-sm font-bold text-text leading-snug">
                      {a.title}
                    </span>
                  </div>
                  <SeverityBadge severity={a.severity} />
                </div>
                <p className="text-[13.5px] text-muted leading-relaxed m-0 pl-12">
                  {a.body}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-mono tabular-nums text-muted pl-12 pt-1">
                  <span>{new Date(a.createdAt).toLocaleString()}</span>
                  {a.relatedReportId && (
                    <Link
                      to={`/reports/${a.relatedReportId}`}
                      className="inline-flex items-center gap-1 font-sans font-semibold text-primary hover:underline no-underline"
                    >
                      Open report
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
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
