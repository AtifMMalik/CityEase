import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Search,
  X,
  Send,
  Forward,
  Lock,
  Upload,
  LayoutList,
  Rows3,
  SlidersHorizontal,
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
  Button,
  LoadingState,
  ErrorBanner,
  EmptyState,
} from '../shared/components/UI';
import LocationPickerMap from '../shared/components/LocationPickerMap';
import api, { resolveMediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';

const TYPE_ICON = {
  grievance: FileWarning,
  garbage: BrushCleaning,
  crime: ShieldAlert,
  bribery: Banknote,
};

const DEFAULT_DISPLAY = {
  view: 'cards',
  showDepartment: true,
  showReporter: true,
  showDate: true,
  showCount: true,
  strikeClosed: true,
};

export default function ReportsAdminPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  // Dub-style Display controls (Card vs Rows + property toggles + strike closed)
  const [display, setDisplay] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('cityease-reports-display') || 'null');
      return saved ? { ...DEFAULT_DISPLAY, ...saved } : DEFAULT_DISPLAY;
    } catch {
      return DEFAULT_DISPLAY;
    }
  });
  const [displayOpen, setDisplayOpen] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const displayRef = useRef(null);

  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [afterFile, setAfterFile] = useState(null);
  const [msgBody, setMsgBody] = useState('');
  const [msgInternal, setMsgInternal] = useState(false);
  const [forwardEmail, setForwardEmail] = useState('');
  const [forwardNote, setForwardNote] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');

  const updateDisplay = (patch) => {
    setDisplay((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem('cityease-reports-display', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!displayOpen) return undefined;
    const onOutside = (e) => {
      if (displayRef.current && !displayRef.current.contains(e.target)) setDisplayOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setDisplayOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [displayOpen]);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 20 };
      if (q.trim()) params.q = q.trim();
      if (type) params.type = type;
      if (status) params.status = status;
      const { data } = await api.get('/api/reports', { params });
      setReports(data.reports || []);
      setPagination(data.pagination || { page: 1, total: 0, pages: 1 });
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load reports.');
    } finally {
      setLoading(false);
    }
  }, [page, q, type, status]);

  useEffect(() => {
    document.title = 'Reports | CityEase Admin';
    loadList();
  }, [loadList]);

  useEffect(() => {
    api
      .get('/api/admin/users')
      .then(({ data }) => {
        setOfficers((data.users || []).filter((u) => u.role !== 'citizen'));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selected && !drawerLoading) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, drawerLoading]);

  const handleCopy = (e, trackingId) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(trackingId).catch(() => {});
    setCopiedId(trackingId);
    setTimeout(() => setCopiedId((prev) => (prev === trackingId ? '' : prev)), 1500);
  };

  const openReport = async (id) => {
    setDrawerLoading(true);
    setActionMsg('');
    setActionErr('');
    setAfterFile(null);
    try {
      const { data } = await api.get(`/api/reports/${id}`);
      setSelected(data.report);
      setMessages(data.messages || []);
      setNextStatus(data.report.status);
      setRejectionReason(data.report.rejectionReason || '');
    } catch (err) {
      setActionErr(err.response?.data?.error || 'Could not open report.');
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!selected) return;
    setActionErr('');
    setActionMsg('');
    try {
      const fd = new FormData();
      fd.append('status', nextStatus);
      fd.append('note', statusNote);
      fd.append('rejectionReason', rejectionReason);
      if (afterFile) fd.append('afterMedia', afterFile);
      const { data } = await api.patch(`/api/reports/${selected._id}/status`, fd);
      setSelected(data.report);
      setStatusNote('');
      setAfterFile(null);
      setActionMsg('Status updated and citizen notified.');
      loadList();
    } catch (err) {
      setActionErr(err.response?.data?.error || 'Could not update status.');
    }
  };

  const handleAssign = async (officerId) => {
    if (!selected) return;
    try {
      const { data } = await api.patch(`/api/reports/${selected._id}/assign`, {
        officerId: officerId || null,
      });
      setSelected(data.report);
      setActionMsg('Officer assignment updated.');
      loadList();
    } catch (err) {
      setActionErr(err.response?.data?.error || 'Assignment failed.');
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!selected || !msgBody.trim()) return;
    setActionErr('');
    try {
      const { data } = await api.post(`/api/reports/${selected._id}/messages`, {
        body: msgBody.trim(),
        internal: msgInternal,
      });
      setMessages((prev) => [...prev, data.message]);
      setMsgBody('');
      setActionMsg(msgInternal ? 'Internal note added.' : 'Reply sent to citizen.');
    } catch (err) {
      setActionErr(err.response?.data?.error || 'Could not send message.');
    }
  };

  const handleForward = async (e) => {
    e.preventDefault();
    if (!selected || !forwardEmail.trim()) return;
    setActionErr('');
    try {
      await api.post(`/api/reports/${selected._id}/forward`, {
        to: forwardEmail.trim(),
        note: forwardNote.trim(),
      });
      setActionMsg(`Forwarded securely to ${forwardEmail} (mode: dev console/SMTP).`);
      setForwardEmail('');
      setForwardNote('');
    } catch (err) {
      setActionErr(err.response?.data?.error || 'Forward failed.');
    }
  };

  const allowedTypes =
    user?.role === 'police_officer'
      ? ['crime']
      : user?.role === 'vigilance_officer'
      ? ['bribery']
      : user?.role === 'municipal_officer'
      ? ['garbage', 'grievance']
      : ['grievance', 'garbage', 'crime', 'bribery'];

  const activeFilters = Boolean(q.trim() || type || status);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Operations Queue"
        title="Reports"
        description={`${pagination.total} report(s) in your authorized scope. Closed items are struck through for quick scanning.`}
      />

      {/* Dub-style Filter + Display Toolbar */}
      <search>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="admin-report-search" className="visually-hidden">
              Search reports
            </label>
            <input
              id="admin-report-search"
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search tracking ID, title, address..."
              className="control-compact w-full pl-9"
            />
          </div>

          <label htmlFor="admin-report-type" className="visually-hidden">
            Filter by type
          </label>
          <select
            id="admin-report-type"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            className="control-compact"
          >
            <option value="">All types</option>
            {allowedTypes.map((t) => (
              <option key={t} value={t} className="capitalize">
                {t}
              </option>
            ))}
          </select>

          <label htmlFor="admin-report-status" className="visually-hidden">
            Filter by status
          </label>
          <select
            id="admin-report-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="control-compact"
          >
            <option value="">All statuses</option>
            <option value="submitted">Submitted</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>

          {activeFilters && (
            <button
              type="button"
              onClick={() => {
                setQ('');
                setType('');
                setStatus('');
                setPage(1);
              }}
              className="px-2.5 min-h-[38px] rounded-[10px] text-xs font-semibold text-muted hover:text-text hover:bg-surface-muted cursor-pointer transition-colors"
            >
              Reset
            </button>
          )}

          {/* Dub View Toggle + Display Popover */}
          <div className="flex items-center gap-1.5 ml-auto">
            <div
              className="inline-flex p-0.5 rounded-[10px] border border-border bg-surface-muted"
              role="group"
              aria-label="List layout"
            >
              <button
                type="button"
                aria-pressed={display.view === 'cards'}
                aria-label="Card list view"
                onClick={() => updateDisplay({ view: 'cards' })}
                className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-all ${
                  display.view === 'cards'
                    ? 'bg-surface text-text shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                    : 'text-muted hover:text-text'
                }`}
              >
                <LayoutList className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-pressed={display.view === 'rows'}
                aria-label="Compact table view"
                onClick={() => updateDisplay({ view: 'rows' })}
                className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-all ${
                  display.view === 'rows'
                    ? 'bg-surface text-text shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                    : 'text-muted hover:text-text'
                }`}
              >
                <Rows3 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div ref={displayRef} className="relative">
              <button
                type="button"
                aria-expanded={displayOpen}
                onClick={() => setDisplayOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-[10px] border border-border bg-surface hover:border-border-strong text-xs font-semibold text-text cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                Display
              </button>

              {displayOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] w-56 p-3 rounded-xl border border-border bg-surface shadow-[0_14px_32px_-8px_rgba(0,0,0,0.16)] z-30 space-y-2">
                  <div className="text-[10.5px] font-mono font-semibold uppercase tracking-wider text-muted pb-1 border-b border-border">
                    Show properties
                  </div>
                  {[
                    { key: 'showDepartment', label: 'Department' },
                    { key: 'showReporter', label: 'Reporter' },
                    { key: 'showDate', label: 'Created date' },
                    { key: 'showCount', label: 'Supporter count' },
                    { key: 'strikeClosed', label: 'Strike through closed' },
                  ].map((opt) => (
                    <label
                      key={opt.key}
                      className="flex items-center justify-between gap-2 text-xs font-medium text-text cursor-pointer py-0.5"
                    >
                      <span>{opt.label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(display[opt.key])}
                        onChange={(e) => updateDisplay({ [opt.key]: e.target.checked })}
                        className="w-4 h-4 accent-primary"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </search>

      <ErrorBanner message={error} onRetry={loadList} />

      {loading ? (
        <Card className="overflow-hidden">
          <LoadingState label="Loading reports..." />
        </Card>
      ) : reports.length === 0 ? (
        <EmptyState
          title="No reports match filters"
          description="Try broadening your search or resetting filters."
        />
      ) : display.view === 'cards' ? (
        /* Dub-style Short-Link Stacked Cards View */
        <div className="space-y-3">
          <div className="dub-list">
            {reports.map((r) => {
              const Icon = TYPE_ICON[r.type] || FileWarning;
              const isClosed = r.status === 'resolved' || r.status === 'rejected';
              const struck = display.strikeClosed && isClosed;
              const copied = copiedId === r.trackingId;
              const count = r.supporterCount || (r.supporters?.length || 1);
              return (
                <div
                  key={r._id}
                  onClick={() => openReport(r._id)}
                  className={`dub-row px-4 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 cursor-pointer ${
                    isClosed ? 'dub-row-closed' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-full bg-surface-muted border border-border flex items-center justify-center shrink-0 text-primary">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openReport(r._id);
                          }}
                          className={`font-mono text-[13.5px] font-bold tabular-nums bg-transparent border-0 p-0 cursor-pointer truncate ${
                            struck ? 'dub-struck' : 'text-text hover:underline'
                          }`}
                        >
                          cityease/{r.trackingId}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, r.trackingId)}
                          aria-label={`Copy tracking ID ${r.trackingId}`}
                          className="w-6 h-6 rounded-full hover:bg-surface-muted flex items-center justify-center text-muted hover:text-text cursor-pointer shrink-0 transition-colors"
                        >
                          {copied ? <Check className="w-3 h-3 text-[#10B981]" /> : <Copy className="w-3 h-3" />}
                        </button>
                        {r.escalatedAt && r.status === 'submitted' && (
                          <span className="text-[10px] font-mono font-bold text-warning-text bg-warning-soft border border-warning-border px-1.5 py-0.5 rounded-full">
                            OVERDUE
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-muted min-w-0 mt-0.5 flex-wrap">
                        <CornerDownRight className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
                        <span className={`truncate max-w-md ${struck ? 'line-through decoration-border-strong' : 'text-text/85 font-medium'}`}>
                          {r.title}
                        </span>
                        {display.showDepartment && r.departmentId?.name && (
                          <>
                            <span className="hidden md:inline text-border-strong">·</span>
                            <span className="hidden md:inline truncate">{r.departmentId.name}</span>
                          </>
                        )}
                        {display.showReporter && (
                          <>
                            <span className="hidden lg:inline text-border-strong">·</span>
                            <span className="hidden lg:inline">
                              {r.anonymous ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-accent-text">
                                  <Lock className="w-3 h-3" aria-hidden="true" /> Anon
                                </span>
                              ) : (
                                r.reporter?.name || 'Citizen'
                              )}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Metrics & Status (Dub click-count badge equivalent) */}
                  <div className="flex items-center gap-2 shrink-0 ml-auto">
                    {display.showCount && (
                      <span
                        title={`${count} supporter(s)`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-border bg-surface-subtle text-[11px] font-mono font-semibold text-text tabular-nums whitespace-nowrap"
                      >
                        <ThumbsUp className="w-3 h-3 text-muted" aria-hidden="true" />
                        {count}
                      </span>
                    )}
                    {display.showDate && (
                      <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md border border-border bg-surface-subtle text-[11px] font-mono text-muted tabular-nums whitespace-nowrap">
                        {new Date(r.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </span>
                    )}
                    <StatusBadge status={r.status} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-xs text-muted px-1 pt-1">
            <span className="font-mono tabular-nums">
              Page {pagination.page} of {pagination.pages || 1} · {pagination.total} total
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Prev
              </Button>
              <Button size="sm" variant="secondary" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </div>
      ) : (
        /* Compact Dense Rows / Table View */
        <Card className="overflow-hidden">
          <div
            tabIndex={0}
            role="region"
            aria-label="Reports queue table"
            className="responsive-table-wrap stack-on-narrow thin-scroll"
          >
            <table className="text-left text-sm">
              <thead className="bg-surface-subtle text-[11px] font-mono font-semibold text-muted uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-4 py-2.5 border-b border-border">ID</th>
                  <th scope="col" className="px-4 py-2.5 border-b border-border">Title &amp; Category</th>
                  {display.showDepartment && <th scope="col" className="px-4 py-2.5 border-b border-border">Department</th>}
                  {display.showReporter && <th scope="col" className="px-4 py-2.5 border-b border-border">Reporter</th>}
                  {display.showCount && <th scope="col" className="px-4 py-2.5 border-b border-border">Count</th>}
                  <th scope="col" className="px-4 py-2.5 border-b border-border">Status</th>
                  {display.showDate && <th scope="col" className="px-4 py-2.5 border-b border-border">Date</th>}
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => {
                  const isClosed = r.status === 'resolved' || r.status === 'rejected';
                  const struck = display.strikeClosed && isClosed;
                  const count = r.supporterCount || (r.supporters?.length || 1);
                  return (
                    <tr
                      key={r._id}
                      onClick={() => openReport(r._id)}
                      className={`hover:bg-primary-soft/50 cursor-pointer transition-colors ${isClosed ? 'bg-surface-subtle/60' : ''}`}
                    >
                      <td data-label="ID" className="px-4 py-2.5 whitespace-nowrap border-b border-border">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openReport(r._id);
                          }}
                          className={`font-mono text-xs font-bold tabular-nums bg-transparent border-0 p-0 cursor-pointer ${
                            struck ? 'dub-struck' : 'text-text hover:underline'
                          }`}
                        >
                          #{r.trackingId}
                        </button>
                      </td>
                      <td data-label="Title" className="px-4 py-2.5 max-w-xs border-b border-border">
                        <div className={`font-semibold truncate ${struck ? 'line-through text-muted' : 'text-text'}`}>
                          {r.title}
                        </div>
                        <div className="text-[11px] text-muted truncate capitalize">{r.type} · {r.category}</div>
                      </td>
                      {display.showDepartment && (
                        <td data-label="Department" className="px-4 py-2.5 text-xs text-muted border-b border-border">
                          {r.departmentId?.name || '—'}
                        </td>
                      )}
                      {display.showReporter && (
                        <td data-label="Reporter" className="px-4 py-2.5 text-xs text-muted border-b border-border">
                          {r.anonymous ? (
                            <span className="inline-flex items-center gap-1 text-accent-text font-semibold">
                              <Lock className="w-3 h-3" aria-hidden="true" /> Anon
                            </span>
                          ) : (
                            r.reporter?.name || 'Citizen'
                          )}
                        </td>
                      )}
                      {display.showCount && (
                        <td data-label="Count" className="px-4 py-2.5 text-xs font-mono tabular-nums text-text border-b border-border">
                          {count}
                        </td>
                      )}
                      <td data-label="Status" className="px-4 py-2.5 border-b border-border">
                        <StatusBadge status={r.status} />
                      </td>
                      {display.showDate && (
                        <td data-label="Date" className="px-4 py-2.5 text-xs font-mono tabular-nums text-muted whitespace-nowrap border-b border-border">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 bg-surface-subtle flex items-center justify-between text-xs text-muted">
            <span className="font-mono tabular-nums">
              Page {pagination.page} of {pagination.pages || 1}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Prev
              </Button>
              <Button size="sm" variant="secondary" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Slide-over Detail Drawer */}
      {(selected || drawerLoading) && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Report details drawer"
        >
          <div className="fixed inset-0 bg-black/35 backdrop-blur-[2px]" onClick={() => setSelected(null)} />
          <div className="relative w-full max-w-xl bg-surface h-full shadow-[0_24px_48px_-12px_rgba(0,0,0,0.28)] z-10 flex flex-col border-l border-border">
            <div className="px-5 py-4 border-b border-border bg-surface-subtle flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-mono font-bold tabular-nums text-accent-text">
                  {selected?.trackingId ? `cityease/${selected.trackingId}` : ''}
                </div>
                <h2 className="text-base font-bold text-text truncate m-0">
                  {selected?.title || 'Loading...'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close report drawer"
                className="w-9 h-9 rounded-xl hover:bg-surface-muted text-muted flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 thin-scroll">
              {drawerLoading ? (
                <LoadingState label="Loading report details..." />
              ) : selected ? (
                <>
                  {actionMsg && (
                    <div role="status" className="p-3 rounded-xl bg-success-soft border border-success-border text-xs font-semibold text-success-text">
                      {actionMsg}
                    </div>
                  )}
                  <ErrorBanner message={actionErr} />

                  <div className="text-sm text-text space-y-2">
                    <p className="m-0 leading-relaxed">{selected.description || 'No description provided.'}</p>
                    <div className="text-xs text-muted flex flex-wrap gap-x-4 gap-y-1.5 pt-2 border-t border-border">
                      <span><strong className="text-text">Type:</strong> {selected.type} / {selected.category}</span>
                      <span><strong className="text-text">Department:</strong> {selected.departmentId?.name}</span>
                      <span>
                        <strong className="text-text">Reporter:</strong>{' '}
                        {selected.anonymous
                          ? 'Anonymous Citizen (protected)'
                          : `${selected.reporter?.name || 'Citizen'} (${selected.reporter?.phone || selected.reporter?.email || '—'})`}
                      </span>
                      {selected.type === 'bribery' && selected.briberyOffice && (
                        <span><strong className="text-text">Office:</strong> {selected.briberyOffice}</span>
                      )}
                      {selected.type === 'bribery' && selected.amountDemanded != null && (
                        <span className="tabular-nums"><strong className="text-text">Amount:</strong> {selected.amountDemanded}</span>
                      )}
                    </div>
                  </div>

                  {(selected.media?.length > 0 || selected.afterMedia?.length > 0) && (
                    <div className="grid grid-cols-3 gap-2.5">
                      {selected.media?.map((m) => (
                        <a key={m.filename} href={resolveMediaUrl(m.url)} target="_blank" rel="noreferrer" className="aspect-square rounded-xl overflow-hidden border border-border">
                          {m.mimeType?.startsWith('video/') ? (
                            <video src={resolveMediaUrl(m.url)} controls className="w-full h-full object-cover" />
                          ) : (
                            <img src={resolveMediaUrl(m.url)} alt="Report evidence" className="w-full h-full object-cover" />
                          )}
                        </a>
                      ))}
                      {selected.afterMedia?.map((m) => (
                        <a key={m.filename} href={resolveMediaUrl(m.url)} target="_blank" rel="noreferrer" className="relative aspect-square rounded-xl overflow-hidden border-2 border-primary">
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[9px] font-mono font-bold bg-primary text-white rounded-md">
                            AFTER
                          </span>
                          <img src={resolveMediaUrl(m.url)} alt="After photo" className="w-full h-full object-cover" />
                        </a>
                      ))}
                    </div>
                  )}

                  {selected.location?.coordinates && (
                    <LocationPickerMap lat={selected.location.coordinates[1]} lng={selected.location.coordinates[0]} draggable={false} height="160px" />
                  )}

                  <div className="p-4 rounded-2xl bg-surface-subtle border border-border space-y-3">
                    <h3 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted m-0">
                      Update Status &amp; Assignment
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="drawer-status" className="block text-xs font-semibold text-text mb-1">Status</label>
                        <select id="drawer-status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="control-compact w-full">
                          <option value="submitted">Submitted</option>
                          <option value="acknowledged">Acknowledged</option>
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="drawer-assign" className="block text-xs font-semibold text-text mb-1">Assign Officer</label>
                        <select id="drawer-assign" value={selected.assignedOfficerId?._id || ''} onChange={(e) => handleAssign(e.target.value)} className="control-compact w-full">
                          <option value="">Unassigned</option>
                          {officers.map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
                        </select>
                      </div>
                    </div>

                    {nextStatus === 'rejected' && (
                      <input type="text" value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} placeholder="Rejection reason (required)" className="control-compact w-full" />
                    )}

                    {selected.type === 'garbage' && nextStatus === 'resolved' && (
                      <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-primary bg-primary-soft text-xs font-semibold text-primary cursor-pointer">
                        <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{afterFile ? `Selected: ${afterFile.name}` : 'Upload required "after" photo'}</span>
                        <input type="file" accept="image/*" onChange={(e) => setAfterFile(e.target.files?.[0] || null)} className="sr-only" />
                      </label>
                    )}

                    <input type="text" value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="Optional update note for citizen..." className="control-compact w-full" />
                    <Button size="sm" onClick={handleUpdateStatus}>Save Status Update</Button>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted m-0">
                      Thread &amp; Internal Notes
                    </h3>
                    <div className="space-y-2 max-h-48 overflow-y-auto thin-scroll">
                      {messages.map((m) => (
                        <div key={m._id} className={`p-3 rounded-xl text-xs border ${m.internal ? 'bg-warning-soft border-warning-border' : 'bg-surface border-border'}`}>
                          <div className="flex justify-between text-[11px] text-muted mb-1">
                            <span className="font-bold text-text">{m.senderName} {m.internal && '(Internal Note)'}</span>
                            <span className="font-mono tabular-nums">{new Date(m.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-text m-0">{m.body}</p>
                        </div>
                      ))}
                    </div>
                    <form onSubmit={handleSendMessage} className="space-y-2">
                      <div className="flex gap-2">
                        <input type="text" value={msgBody} onChange={(e) => setMsgBody(e.target.value)} placeholder={msgInternal ? 'Add internal officer note...' : 'Reply to citizen...'} className="control-compact flex-1" />
                        <Button type="submit" size="sm" aria-label="Send message"><Send className="w-4 h-4" aria-hidden="true" /></Button>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-muted cursor-pointer">
                        <input type="checkbox" checked={msgInternal} onChange={(e) => setMsgInternal(e.target.checked)} className="w-4 h-4 accent-primary" />
                        Save as internal note (hidden from citizen)
                      </label>
                    </form>
                  </div>

                  <form onSubmit={handleForward} className="p-4 rounded-2xl border border-border bg-surface space-y-2.5">
                    <h3 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5 m-0">
                      <Forward className="w-3.5 h-3.5" aria-hidden="true" /> Forward by Email (Expiring Media Links)
                    </h3>
                    <input type="email" required value={forwardEmail} onChange={(e) => setForwardEmail(e.target.value)} placeholder="recipient@agency.gov" className="control-compact w-full" />
                    <input type="text" value={forwardNote} onChange={(e) => setForwardNote(e.target.value)} placeholder="Optional note..." className="control-compact w-full" />
                    <Button type="submit" size="sm" variant="secondary">Forward Report</Button>
                  </form>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
