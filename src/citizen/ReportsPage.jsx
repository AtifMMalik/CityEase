import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FileText, CloudOff, RefreshCw, Plus } from 'lucide-react';
import { Card, StatusBadge, EmptyState, LoadingState, ErrorBanner, Button } from '../shared/components/UI';
import { getOfflineQueue, removeOfflineReport, buildFormDataFromQueued } from '../shared/offlineQueue';
import { useAuth } from '../context/AuthContext';
import { REPORT_TYPE_META } from '../shared/constants';
import { STRINGS } from '../shared/strings';
import api from '../api/client';

export default function ReportsPage() {
  const { user, setAuthModalOpen, isOnline } = useAuth();
  const [reports, setReports] = useState([]);
  const [offlineItems, setOfflineItems] = useState(() => getOfflineQueue());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterType, setFilterType] = useState('all');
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
        <h1 className="text-2xl font-bold tracking-tight text-[#151618]">My Reports</h1>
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
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-mono text-[#5C5952]">02 /</div>
          <h1 className="text-2xl font-bold tracking-tight text-[#151618] m-0">My Reports</h1>
        </div>
        <Link
          to="/report/grievance"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full bg-[#BA5E3E] text-white text-xs font-semibold hover:bg-[#A44F32] no-underline"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> New
        </Link>
      </div>

      {/* Type filter pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { key: 'all', label: 'All' },
          { key: 'grievance', label: 'Grievance' },
          { key: 'garbage', label: 'CleanSpot' },
          { key: 'crime', label: 'Crime' },
          { key: 'bribery', label: 'Bribery' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilterType(t.key)}
            className={`px-3.5 py-1.5 min-h-[38px] rounded-full text-xs font-medium shrink-0 cursor-pointer border transition-colors ${
              filterType === t.key
                ? 'bg-[#151618] text-white border-[#151618]'
                : 'bg-[#FAF9F5] text-[#3D3A34] border-[#D5D0C5] hover:border-[#151618]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {/* Offline Queue Items */}
      {offlineItems.length > 0 && (
        <section aria-label="Queued offline reports" className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#7A520B]">
            Queued Offline ({offlineItems.length})
          </h2>
          {offlineItems.map((entry) => (
            <Card key={entry.localId} className="p-3.5 border-[#E6D4AD] bg-[#F5EBD4]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A520B]">
                    <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
                    {STRINGS.offline.notSentYet}
                  </span>
                  <div className="text-sm font-semibold text-[#151618] mt-0.5">
                    {entry.fields?.title || 'Queued report'}
                  </div>
                  <div className="text-xs text-[#5C5952]">
                    {entry.fields?.type} · Saved {new Date(entry.createdAt).toLocaleString()}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={retryingId === entry.localId}
                  onClick={() => handleRetryOne(entry)}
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
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#BA5E3E] text-white text-sm font-medium no-underline"
            >
              File your first report
            </Link>
          }
        />
      ) : (
        <div className="space-y-2.5 overflow-x-clip px-1">
          {reports.map((r) => (
            <Link
              key={r._id}
              to={`/reports/${r._id}`}
              className="ticket-card px-5 py-4 flex items-center justify-between gap-3 no-underline"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[14px] font-bold font-mono text-[#151618]">#{r.trackingId}</span>
                  <span className="text-[10px] font-medium text-[#5C5952] uppercase tracking-wider">
                    {REPORT_TYPE_META[r.type]?.label || r.type}
                  </span>
                </div>
                <div className="text-[13px] font-medium text-[#3D3A34] truncate">{r.title}</div>
                <div className="text-[11px] text-[#5C5952] mt-1">
                  {r.departmentId?.name || 'Assigned Department'} · {new Date(r.createdAt).toLocaleDateString()}
                </div>
              </div>
              <StatusBadge status={r.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
