import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Send, Star, RotateCcw, MapPin } from 'lucide-react';
import { Card, StatusBadge, LoadingState, ErrorBanner, Button } from '../shared/components/UI';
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

  const [lng, lat] = report.location?.coordinates || [77.209, 28.6139];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link to="/reports" aria-label="Back to My Reports" className="w-10 h-10 rounded-lg hover:bg-[#EBF2F6] inline-flex items-center justify-center text-[#0B3D5C]">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="min-w-0">
          <div className="text-xs font-mono font-semibold text-[#0F9D8A]">{report.trackingId}</div>
          <h1 className="text-lg font-bold text-[#0B3D5C] truncate">{report.title}</h1>
        </div>
      </div>

      <ErrorBanner message={error} />

      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status={report.status} />
          <span className="text-xs text-[#52606D]">{new Date(report.createdAt).toLocaleString()}</span>
        </div>
        {report.description && <p className="text-sm text-[#17202A]">{report.description}</p>}
        <div className="text-xs text-[#52606D] space-y-1 pt-1 border-t border-[#E2E8F0]">
          <div><strong>Category:</strong> {report.category} ({report.type})</div>
          <div><strong>Assigned Office:</strong> {report.departmentId?.name || 'Pending'}</div>
          {report.rejectionReason && (
            <div className="text-[#8E2226]"><strong>Rejection Reason:</strong> {report.rejectionReason}</div>
          )}
          {report.anonymous && (
            <div className="text-[#0B6E5F] font-medium">Your identity is hidden from officers on this bribery report.</div>
          )}
        </div>
      </Card>

      {/* Media Gallery */}
      {(report.media?.length > 0 || report.afterMedia?.length > 0) && (
        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-[#17202A]">Evidence & Resolution Photos</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {report.media?.map((m) => (
              <div key={m.filename} className="rounded-lg overflow-hidden border border-[#E2E8F0] bg-[#F1F5F9]">
                {m.mimeType?.startsWith('video/') ? (
                  <video src={resolveMediaUrl(m.url)} controls className="w-full h-32 object-cover" />
                ) : (
                  <a href={resolveMediaUrl(m.url)} target="_blank" rel="noreferrer">
                    <img src={resolveMediaUrl(m.url)} alt="Evidence" className="w-full h-32 object-cover" />
                  </a>
                )}
              </div>
            ))}
            {report.afterMedia?.map((m) => (
              <div key={m.filename} className="relative rounded-lg overflow-hidden border-2 border-[#0F9D8A]">
                <span className="absolute top-1 left-1 px-1.5 py-0.5 text-[10px] font-bold bg-[#0F9D8A] text-white rounded">
                  AFTER
                </span>
                <a href={resolveMediaUrl(m.url)} target="_blank" rel="noreferrer">
                  <img src={resolveMediaUrl(m.url)} alt="After resolution" className="w-full h-32 object-cover" />
                </a>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Rating & Reopen after Resolution */}
      {report.status === 'resolved' && (
        <Card className="p-4 space-y-3 border-[#9ADACD] bg-[#F4FBF9]">
          <h2 className="text-sm font-semibold text-[#0B6E5F]">Resolution Feedback</h2>
          {report.rating ? (
            <div className="text-sm text-[#17202A]">
              You rated this resolution <strong>{report.rating}/5</strong>
              {report.ratingFeedback ? ` — "${report.ratingFeedback}"` : ''}.
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1" role="radiogroup" aria-label="Rate resolution from 1 to 5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRatingVal(n)}
                    aria-label={`${n} stars`}
                    className="w-10 h-10 rounded-lg flex items-center justify-center cursor-pointer hover:bg-[#E6F6F3]"
                  >
                    <Star
                      className={`w-6 h-6 ${n <= ratingVal ? 'fill-[#E8A317] text-[#E8A317]' : 'text-[#CBD5E1]'}`}
                    />
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Optional feedback..."
                className="w-full px-3 py-2 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm bg-white"
              />
              <Button size="sm" variant="accent" loading={ratingSaving} onClick={handleRate}>
                Submit Rating
              </Button>
            </div>
          )}

          {canReopen && (
            <div className="pt-2 border-t border-[#CBEBE3]">
              <Button size="sm" variant="secondary" loading={reopening} onClick={handleReopen}>
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Issue not fixed? Reopen (within 7 days)
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* Location Map */}
      <Card className="p-4 space-y-2">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-[#17202A]">
          <MapPin className="w-4 h-4 text-[#0B3D5C]" aria-hidden="true" /> Location
        </div>
        {report.address && <p className="text-xs text-[#52606D]">{report.address}</p>}
        <LocationPickerMap lat={lat} lng={lng} draggable={false} height="180px" />
      </Card>

      {/* Status Timeline */}
      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[#17202A]">Status Timeline</h2>
        <ol className="space-y-3 m-0 p-0 list-none border-l-2 border-[#E2E8F0] pl-4">
          {(report.history || []).map((h, i) => (
            <li key={i} className="relative">
              <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#0B3D5C]" />
              <div className="text-xs font-semibold text-[#0B3D5C] capitalize">
                {h.status.replace('_', ' ')}
              </div>
              {h.note && <div className="text-xs text-[#17202A]">{h.note}</div>}
              <div className="text-[11px] text-[#52606D]">{new Date(h.changedAt).toLocaleString()}</div>
            </li>
          ))}
        </ol>
      </Card>

      {/* Two-way Message Thread */}
      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[#17202A]">Messages</h2>
        <div className="space-y-2 max-h-72 overflow-y-auto thin-scroll">
          {messages.length === 0 ? (
            <p className="text-xs text-[#52606D]">No messages yet. Ask a question or share an update below.</p>
          ) : (
            messages.map((m) => {
              const mine = String(m.senderId) === String(user?._id);
              return (
                <div
                  key={m._id}
                  className={`p-3 rounded-lg text-sm ${
                    mine ? 'bg-[#EBF2F6] ml-6' : 'bg-[#F8FAFC] border border-[#E2E8F0] mr-6'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-[#52606D] mb-1">
                    <span className="font-semibold text-[#17202A]">{m.senderName}</span>
                    <span>{new Date(m.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-[#17202A] m-0">{m.body}</p>
                </div>
              );
            })
          )}
        </div>
        <form onSubmit={handleSendMessage} className="flex gap-2">
          <label htmlFor="reply-input" className="visually-hidden">Write a message</label>
          <input
            id="reply-input"
            type="text"
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
            placeholder="Write a message to the assigned office..."
            className="flex-1 px-3 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm"
          />
          <Button type="submit" loading={sending} aria-label="Send message">
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </Card>
    </div>
  );
}
