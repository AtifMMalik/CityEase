import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Send, Star, RotateCcw, MapPin, ShieldCheck } from 'lucide-react';
import {
  Card,
  PageHeader,
  StatusBadge,
  LoadingState,
  ErrorBanner,
  Button,
} from '../shared/components/UI';
import LocationPickerMap from '../shared/components/LocationPickerMap';
import api, { resolveMediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function ReportDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [report, setReport] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [sending, setSending] = useState(false);
  const [ratingVal, setRatingVal] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [ratingSaving, setRatingSaving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [loadedAt, setLoadedAt] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/api/reports/${id}`);
      setReport(data.report);
      setMessages(data.messages || []);
      setLoadedAt(Date.now());
      if (data.report.rating) setRatingVal(data.report.rating);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load report details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    document.title = 'Report Details | CityEase';
    load();
  }, [load]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!replyBody.trim()) return;
    setSending(true);
    try {
      const { data } = await api.post(`/api/reports/${id}/messages`, { body: replyBody.trim() });
      setMessages((prev) => [...prev, data.message]);
      setReplyBody('');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const handleRate = async () => {
    setRatingSaving(true);
    try {
      await api.post(`/api/reports/${id}/rate`, { rating: ratingVal, feedback });
      setReport((prev) => ({ ...prev, rating: ratingVal, ratingFeedback: feedback }));
    } catch (err) {
      setError(err.response?.data?.error || 'Could not submit rating.');
    } finally {
      setRatingSaving(false);
    }
  };

  const handleReopen = async () => {
    setReopening(true);
    try {
      await api.post(`/api/reports/${id}/reopen`, { reason: 'Issue still not resolved.' });
      await load();
    } catch (err) {
      setError(err.response?.data?.error || 'Cannot reopen this report.');
    } finally {
      setReopening(false);
    }
  };

  if (loading) return <LoadingState label="Loading report..." />;
  if (error && !report) return <ErrorBanner message={error} onRetry={load} />;
  if (!report) return null;

  const canReopen =
    report.status === 'resolved' &&
    report.resolvedAt &&
    (loadedAt - new Date(report.resolvedAt).getTime()) / (1000 * 60 * 60 * 24) <= 7;

  const [lng, lat] = report.location?.coordinates || [74.857, 32.7266];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={`#${report.trackingId}`}
        title={report.title}
        backTo="/reports"
        backLabel="Back to My Reports"
      />

      <ErrorBanner message={error} />

      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status={report.status} />
          <span className="text-xs font-mono tabular-nums text-muted">
            {new Date(report.createdAt).toLocaleString()}
          </span>
        </div>
        {report.description && (
          <p className="text-sm text-text leading-relaxed m-0">{report.description}</p>
        )}
        <div className="text-xs text-muted grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-3 border-t border-border">
          <div>
            <strong className="text-text">Category:</strong> {report.category} ({report.type})
          </div>
          <div>
            <strong className="text-text">Assigned Office:</strong>{' '}
            {report.departmentId?.name || 'Pending'}
          </div>
          {report.rejectionReason && (
            <div className="sm:col-span-2 text-emergency-text">
              <strong>Rejection Reason:</strong> {report.rejectionReason}
            </div>
          )}
          {report.anonymous && (
            <div className="sm:col-span-2 inline-flex items-center gap-1.5 text-accent-text font-semibold">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              Your identity is hidden from officers on this bribery report.
            </div>
          )}
        </div>
      </Card>

      {(report.media?.length > 0 || report.afterMedia?.length > 0) && (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold text-text m-0">Evidence &amp; Resolution Photos</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {report.media?.map((m) => (
              <div
                key={m.filename}
                className="aspect-video sm:aspect-square rounded-xl overflow-hidden border border-border bg-surface-muted"
              >
                {m.mimeType?.startsWith('video/') ? (
                  <video src={resolveMediaUrl(m.url)} controls className="w-full h-full object-cover" />
                ) : (
                  <a href={resolveMediaUrl(m.url)} target="_blank" rel="noreferrer">
                    <img
                      src={resolveMediaUrl(m.url)}
                      alt="Submitted evidence"
                      className="w-full h-full object-cover"
                    />
                  </a>
                )}
              </div>
            ))}
            {report.afterMedia?.map((m) => (
              <div
                key={m.filename}
                className="relative aspect-video sm:aspect-square rounded-xl overflow-hidden border-2 border-accent"
              >
                <span className="absolute top-1.5 left-1.5 px-2 py-0.5 text-[10px] font-mono font-bold bg-accent text-white rounded-md">
                  AFTER
                </span>
                <a href={resolveMediaUrl(m.url)} target="_blank" rel="noreferrer">
                  <img
                    src={resolveMediaUrl(m.url)}
                    alt="After resolution"
                    className="w-full h-full object-cover"
                  />
                </a>
              </div>
            ))}
          </div>
        </Card>
      )}

      {report.status === 'resolved' && (
        <Card className="p-5 space-y-3 border-accent-soft-border bg-accent-soft/60">
          <h2 className="text-sm font-bold text-accent-text m-0">Resolution Feedback</h2>
          {report.rating ? (
            <div className="text-sm text-text">
              You rated this resolution <strong className="tabular-nums">{report.rating}/5</strong>
              {report.ratingFeedback ? ` — "${report.ratingFeedback}"` : ''}.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-1" role="group" aria-label="Rate resolution from 1 to 5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={n <= ratingVal}
                    onClick={() => setRatingVal(n)}
                    aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
                    className="w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer hover:bg-white/70 transition-colors"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        n <= ratingVal ? 'fill-[#D68F0B] text-[#D68F0B]' : 'text-[#8A877E]'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Optional feedback..."
                className="control-input"
              />
              <Button size="sm" variant="accent" loading={ratingSaving} onClick={handleRate}>
                Submit Rating
              </Button>
            </div>
          )}

          {canReopen && (
            <div className="pt-3 border-t border-accent-soft-border">
              <Button size="sm" variant="secondary" loading={reopening} onClick={handleReopen}>
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Issue not fixed? Reopen (within 7 days)
              </Button>
            </div>
          )}
        </Card>
      )}

      <Card className="p-5 space-y-2.5">
        <div className="flex items-center gap-1.5 text-sm font-bold text-text">
          <MapPin className="w-4 h-4 text-accent-text" aria-hidden="true" /> Location
        </div>
        {report.address && <p className="text-xs text-muted m-0">{report.address}</p>}
        <LocationPickerMap lat={lat} lng={lng} draggable={false} height="190px" />
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-bold text-text m-0">Status Timeline</h2>
        <ol className="space-y-4 m-0 p-0 list-none border-l-2 border-border pl-4 ml-1">
          {(report.history || []).map((h, i) => (
            <li key={i} className="relative">
              <span
                aria-hidden="true"
                className={`absolute -left-[22px] top-1 w-3 h-3 rounded-full ring-4 ring-white ${
                  i === report.history.length - 1 ? 'bg-accent' : 'bg-primary'
                }`}
              />
              <div className="text-xs font-bold text-primary capitalize">
                {h.status.replace('_', ' ')}
              </div>
              {h.note && <div className="text-xs text-text mt-0.5">{h.note}</div>}
              <div className="text-[11px] font-mono tabular-nums text-muted mt-0.5">
                {new Date(h.changedAt).toLocaleString()}
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-bold text-text m-0">Messages</h2>
        <div className="space-y-2.5 max-h-72 overflow-y-auto thin-scroll">
          {messages.length === 0 ? (
            <p className="text-xs text-muted m-0">
              No messages yet. Ask a question or share an update below.
            </p>
          ) : (
            messages.map((m) => {
              const mine = String(m.senderId) === String(user?._id);
              return (
                <div
                  key={m._id}
                  className={`p-3.5 rounded-2xl text-sm ${
                    mine
                      ? 'bg-primary-soft border border-primary-soft-border ml-6'
                      : 'bg-surface-subtle border border-border mr-6'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted mb-1">
                    <span className="font-bold text-text">{m.senderName}</span>
                    <span className="font-mono tabular-nums">
                      {new Date(m.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-text m-0 leading-relaxed">{m.body}</p>
                </div>
              );
            })
          )}
        </div>
        <form onSubmit={handleSendMessage} className="flex gap-2">
          <label htmlFor="reply-input" className="visually-hidden">
            Write a message
          </label>
          <input
            id="reply-input"
            type="text"
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
            placeholder="Write a message to the assigned office..."
            className="control-input flex-1"
          />
          <Button type="submit" loading={sending} aria-label="Send message" className="shrink-0">
            <Send className="w-4 h-4" aria-hidden="true" />
          </Button>
        </form>
      </Card>
    </div>
  );
}
