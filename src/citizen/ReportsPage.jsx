import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  CloudOff,
  RefreshCw,
  Plus,
  CornerDownRight,
  Copy,
  Check,
  BrushCleaning,
  ShieldAlert,
  FileWarning,
  Banknote,
  ThumbsUp,
} from 'lucide-react';
import {
  Card,
  PageHeader,
  StatusBadge,
  EmptyState,
  LoadingState,
  ErrorBanner,
  Button,
} from '../shared/components/UI';
import { getOfflineQueue, removeOfflineReport, buildFormDataFromQueued } from '../shared/offlineQueue';
import { useAuth } from '../context/AuthContext';
import { STRINGS } from '../shared/strings';
import api from '../api/client';

const TYPE_ICON = {
  grievance: FileWarning,
  garbage: BrushCleaning,
  crime: ShieldAlert,
  bribery: Banknote,
};

export default function ReportsPage() {
  const { user, setAuthModalOpen, isOnline } = useAuth();
  const [reports, setReports] = useState([]);
  const [offlineItems, setOfflineItems] = useState(() => getOfflineQueue());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [strikeClosed, setStrikeClosed] = useState(true);
  const [copiedId, setCopiedId] = useState('');
  const [retryingId, setRetryingId] = useState(null);

  const load = useCallback(async () => {
    setOfflineItems(getOfflineQueue());
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = { mine: 'true', limit: 50 };
      if (filterType !== 'all') params.type = filterType;
      const { data } = await api.get('/api/reports', { params });
      setReports(data.reports || []);
    } catch {
      setError(isOnline ? 'Could not load your reports.' : 'Offline — showing queued local reports only.');
    } finally {
      setLoading(false);
    }
  }, [user, filterType, isOnline]);

  useEffect(() => {
    document.title = 'My Reports | CityEase';
    load();
    const onQueue = () => setOfflineItems(getOfflineQueue());
    window.addEventListener('cityease:queue-updated', onQueue);
    return () => window.removeEventListener('cityease:queue-updated', onQueue);
  }, [load]);

  const handleCopy = (e, trackingId) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard?.writeText(trackingId).catch(() => {});
    setCopiedId(trackingId);
    setTimeout(() => setCopiedId((prev) => (prev === trackingId ? '' : prev)), 1500);
  };

  const handleRetryOne = async (entry) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setRetryingId(entry.localId);
    try {
      const fd = buildFormDataFromQueued(entry);
      await api.post('/api/reports', fd);
      removeOfflineReport(entry.localId);
      await load();
    } catch {
      setError('Still unable to send. Please check your connection and try again.');
    } finally {
      setRetryingId(null);
    }
  };

  if (!user) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Tracking" title="My Reports" />
        <EmptyState
          icon={FileText}
          title="Sign in to view your reports"
          description="Track status updates, reply to officers, and rate resolved issues."
          action={<Button onClick={() => setAuthModalOpen(true)}>Sign in with OTP</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Tracking"
        title="My Reports"
        description="Follow every submitted grievance, CleanSpot, and SafeReport."
        action={
          <Link
            to="/report/grievance"
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-tile-1 text-white text-xs sm:text-[13px] font-semibold hover:bg-tile-1-hover no-underline shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> New
          </Link>
        }
      />

      {/* Dub-style Filter + Display row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter reports by category">
          {[
            { key: 'all', label: 'All' },
            { key: 'grievance', label: 'Grievance' },
            { key: 'garbage', label: 'CleanSpot' },
            { key: 'crime', label: 'Crime' },
            { key: 'bribery', label: 'Bribery' },
          ].map((t) => {
            const active = filterType === t.key;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterType(t.key)}
                className={`px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold shrink-0 cursor-pointer border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-muted border-border hover:border-border-strong hover:text-text'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-muted cursor-pointer">
          <input
            type="checkbox"
            checked={strikeClosed}
            onChange={(e) => setStrikeClosed(e.target.checked)}
            className="w-3.5 h-3.5 accent-primary"
          />
          Strike closed
        </label>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {offlineItems.length > 0 && (
        <section aria-label="Queued offline reports" className="space-y-2">
          <h2 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-warning-text m-0">
            Queued Offline ({offlineItems.length})
          </h2>
          {offlineItems.map((entry) => (
            <Card key={entry.localId} className="p-4 border-warning-border bg-warning-soft">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-warning-text">
                    <CloudOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {STRINGS.offline.notSentYet}
                  </span>
                  <div className="text-sm font-semibold text-text mt-0.5 truncate">
                    {entry.fields?.title || 'Queued report'}
                  </div>
                  <div className="text-xs text-muted mt-0.5">
                    {entry.fields?.type} · Saved {new Date(entry.createdAt).toLocaleString()}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={retryingId === entry.localId}
                  onClick={() => handleRetryOne(entry)}
                  className="shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  {STRINGS.offline.retry}
                </Button>
              </div>
            </Card>
          ))}
        </section>
      )}

      {loading ? (
        <LoadingState label="Loading your reports..." />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No reports found"
          description="Submit a grievance, CleanSpot photo, or SafeReport to track progress here."
          action={
            <Link
              to="/report/grievance"
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-tile-1 hover:bg-tile-1-hover text-white text-sm font-semibold no-underline transition-colors"
            >
              File your first report
            </Link>
          }
        />
      ) : (
        <div className="dub-list">
          {reports.map((r) => {
            const Icon = TYPE_ICON[r.type] || FileWarning;
            const isClosed = r.status === 'resolved' || r.status === 'rejected';
            const struck = strikeClosed && isClosed;
            const copied = copiedId === r.trackingId;
            const count = r.supporterCount || (r.supporters?.length || 1);
            return (
              <Link
                key={r._id}
                to={`/reports/${r._id}`}
                className={`dub-row px-4 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 no-underline ${
                  isClosed ? 'dub-row-closed' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-full bg-surface-muted border border-border flex items-center justify-center shrink-0 text-primary">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`font-mono text-[13px] font-bold tabular-nums truncate ${
                          struck ? 'dub-struck' : 'text-text'
                        }`}
                      >
                        cityease/{r.trackingId}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleCopy(e, r.trackingId)}
                        aria-label={`Copy tracking ID ${r.trackingId}`}
                        className="w-6 h-6 rounded-full hover:bg-surface-muted flex items-center justify-center text-muted hover:text-text cursor-pointer shrink-0 transition-colors"
                      >
                        {copied ? <Check className="w-3 h-3 text-[#10B981]" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted min-w-0 mt-0.5">
                      <CornerDownRight className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
                      <span className={`truncate ${struck ? 'line-through decoration-border-strong' : 'text-text/85 font-medium'}`}>
                        {r.title}
                      </span>
                      <span className="hidden sm:inline text-border-strong">·</span>
                      <span className="hidden sm:inline truncate shrink-0">
                        {r.departmentId?.name || 'Assigned Dept'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-auto">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-border bg-surface-subtle text-[11px] font-mono font-semibold text-text tabular-nums">
                    <ThumbsUp className="w-3 h-3 text-muted" aria-hidden="true" />
                    {count}
                  </span>
                  <StatusBadge status={r.status} />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
