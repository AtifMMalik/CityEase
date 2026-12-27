import React, { useEffect, useState, useCallback } from 'react';
import { Search, X, Send, Forward, Lock, Upload } from 'lucide-react';
import { Card, StatusBadge, Button, LoadingState, ErrorBanner, EmptyState } from '../shared/components/UI';
import LocationPickerMap from '../shared/components/LocationPickerMap';
import api, { resolveMediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function ReportsAdminPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  // Selected drawer report
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  // Drawer form state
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
    api.get('/api/admin/users').then(({ data }) => {
      setOfficers((data.users || []).filter((u) => u.role !== 'citizen'));
    }).catch(() => {});
  }, []);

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
      const { data } = await api.patch(`/api/reports/${selected._id}/assign`, { officerId: officerId || null });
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#0B3D5C]">Reports</h1>
          <p className="text-sm text-[#52606D]">{pagination.total} total report(s) in your authorized scope.</p>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-3 flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <label htmlFor="admin-report-search" className="visually-hidden">Search reports</label>
          <input
            id="admin-report-search"
            type="search"
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Search tracking ID, title, address..."
            className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm"
          />
        </div>

        <label htmlFor="admin-report-type" className="visually-hidden">Filter by type</label>
        <select
          id="admin-report-type"
          value={type}
          onChange={(e) => { setType(e.target.value); setPage(1); }}
          className="px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white"
        >
          <option value="">All types</option>
          {allowedTypes.map((t) => (
            <option key={t} value={t} className="capitalize">{t}</option>
          ))}
        </select>

        <label htmlFor="admin-report-status" className="visually-hidden">Filter by status</label>
        <select
          id="admin-report-status"
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white"
        >
          <option value="">All statuses</option>
          <option value="submitted">Submitted</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="rejected">Rejected</option>
        </select>
      </Card>

      <ErrorBanner message={error} onRetry={loadList} />

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState label="Loading reports..." />
        ) : reports.length === 0 ? (
          <EmptyState title="No reports match filters" description="Try broadening your search or status filter." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="visually-hidden">Reports table</caption>
                <thead className="bg-[#F8FAFC] text-xs font-semibold text-[#52606D] uppercase tracking-wider border-b border-[#E2E8F0]">
                  <tr>
                    <th scope="col" className="px-4 py-3">ID</th>
                    <th scope="col" className="px-4 py-3">Title & Category</th>
                    <th scope="col" className="px-4 py-3">Type</th>
                    <th scope="col" className="px-4 py-3">Department</th>
                    <th scope="col" className="px-4 py-3">Reporter</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {reports.map((r) => (
                    <tr
                      key={r._id}
                      onClick={() => openReport(r._id)}
                      className="hover:bg-[#EBF2F6]/60 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-[#0F9D8A] font-semibold whitespace-nowrap">
                        {r.trackingId}
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="font-medium text-[#17202A] truncate">{r.title}</div>
                        <div className="text-xs text-[#52606D]">{r.category}</div>
                      </td>
                      <td className="px-4 py-3 text-xs capitalize text-[#52606D]">{r.type}</td>
                      <td className="px-4 py-3 text-xs text-[#52606D]">{r.departmentId?.name || '—'}</td>
                      <td className="px-4 py-3 text-xs text-[#52606D]">
                        {r.anonymous ? (
                          <span className="inline-flex items-center gap-1 text-[#0B6E5F] font-medium">
                            <Lock className="w-3 h-3" aria-hidden="true" /> Anonymous
                          </span>
                        ) : (
                          r.reporter?.name || 'Citizen'
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                        {r.escalatedAt && r.status === 'submitted' && (
                          <span className="ml-1.5 text-[10px] font-semibold text-[#8C5E04] bg-[#FDF5E3] px-1.5 py-0.5 rounded">
                            OVERDUE
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#52606D] whitespace-nowrap">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#52606D]">
              <span>Page {pagination.page} of {pagination.pages || 1}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Prev
                </Button>
                <Button size="sm" variant="secondary" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {/* Slide-over Detail Drawer */}
      {(selected || drawerLoading) && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/35" onClick={() => setSelected(null)} />
          <div className="relative w-full max-w-xl bg-white h-full shadow-2xl z-10 flex flex-col">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <div className="text-xs font-mono font-semibold text-[#0F9D8A]">{selected?.trackingId}</div>
                <h2 className="text-base font-bold text-[#0B3D5C] truncate max-w-md">{selected?.title || 'Loading...'}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close report drawer"
                className="w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 thin-scroll">
              {drawerLoading ? (
                <LoadingState label="Loading report details..." />
              ) : selected ? (
                <>
                  {actionMsg && (
                    <div className="p-2.5 rounded-lg bg-[#E6F6F3] border border-[#9ADACD] text-xs font-medium text-[#0B6E5F]">
                      {actionMsg}
                    </div>
                  )}
                  <ErrorBanner message={actionErr} />

                  <div className="text-sm text-[#17202A] space-y-1">
                    <p>{selected.description || 'No description provided.'}</p>
                    <div className="text-xs text-[#52606D] flex flex-wrap gap-x-3 gap-y-1 pt-2">
                      <span><strong>Type:</strong> {selected.type} / {selected.category}</span>
                      <span><strong>Department:</strong> {selected.departmentId?.name}</span>
                      <span>
                        <strong>Reporter:</strong>{' '}
                        {selected.anonymous ? 'Anonymous Citizen (protected)' : `${selected.reporter?.name || 'Citizen'} (${selected.reporter?.phone || selected.reporter?.email || '—'})`}
                      </span>
                      {selected.type === 'bribery' && selected.briberyOffice && (
                        <span><strong>Office:</strong> {selected.briberyOffice}</span>
                      )}
                      {selected.type === 'bribery' && selected.amountDemanded != null && (
                        <span><strong>Amount:</strong> {selected.amountDemanded}</span>
                      )}
                    </div>
                  </div>

                  {/* Media */}
                  {(selected.media?.length > 0 || selected.afterMedia?.length > 0) && (
                    <div className="grid grid-cols-3 gap-2">
                      {selected.media?.map((m) => (
                        <a key={m.filename} href={resolveMediaUrl(m.url)} target="_blank" rel="noreferrer" className="rounded-lg overflow-hidden border border-[#E2E8F0]">
                          {m.mimeType?.startsWith('video/') ? (
                            <video src={resolveMediaUrl(m.url)} controls className="w-full h-24 object-cover" />
                          ) : (
                            <img src={resolveMediaUrl(m.url)} alt="Report evidence" className="w-full h-24 object-cover" />
                          )}
                        </a>
                      ))}
                      {selected.afterMedia?.map((m) => (
                        <a key={m.filename} href={resolveMediaUrl(m.url)} target="_blank" rel="noreferrer" className="relative rounded-lg overflow-hidden border-2 border-[#0F9D8A]">
                          <span className="absolute top-1 left-1 px-1 text-[9px] font-bold bg-[#0F9D8A] text-white rounded">AFTER</span>
                          <img src={resolveMediaUrl(m.url)} alt="After photo" className="w-full h-24 object-cover" />
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Location Mini-Map */}
                  {selected.location?.coordinates && (
                    <LocationPickerMap
                      lat={selected.location.coordinates[1]}
                      lng={selected.location.coordinates[0]}
                      draggable={false}
                      height="160px"
                    />
                  )}

                  {/* Status & Assign Controls */}
                  <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52606D]">Update Status & Assignment</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="drawer-status" className="block text-xs font-medium text-[#17202A] mb-1">Status</label>
                        <select
                          id="drawer-status"
                          value={nextStatus}
                          onChange={(e) => setNextStatus(e.target.value)}
                          className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white"
                        >
                          <option value="submitted">Submitted</option>
                          <option value="acknowledged">Acknowledged</option>
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="drawer-assign" className="block text-xs font-medium text-[#17202A] mb-1">Assign Officer</label>
                        <select
                          id="drawer-assign"
                          value={selected.assignedOfficerId?._id || ''}
                          onChange={(e) => handleAssign(e.target.value)}
                          className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white"
                        >
                          <option value="">Unassigned</option>
                          {officers.map((o) => (
                            <option key={o._id} value={o._id}>{o.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {nextStatus === 'rejected' && (
                      <input
                        type="text"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Rejection reason (required)"
                        className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white"
                      />
                    )}

                    {selected.type === 'garbage' && nextStatus === 'resolved' && (
                      <label className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-[#0F9D8A] bg-[#E6F6F3] text-xs font-medium text-[#0B6E5F] cursor-pointer">
                        <Upload className="w-4 h-4" aria-hidden="true" />
                        <span>{afterFile ? `Selected: ${afterFile.name}` : 'Upload required "after" photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => setAfterFile(e.target.files?.[0] || null)}
                          className="sr-only"
                        />
                      </label>
                    )}

                    <input
                      type="text"
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="Optional update note for citizen..."
                      className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white"
                    />
                    <Button size="sm" onClick={handleUpdateStatus}>Save Status Update</Button>
                  </div>

                  {/* Replies & Internal Notes */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52606D]">Thread & Internal Notes</h3>
                    <div className="space-y-2 max-h-48 overflow-y-auto thin-scroll">
                      {messages.map((m) => (
                        <div
                          key={m._id}
                          className={`p-2.5 rounded-lg text-xs border ${
                            m.internal
                              ? 'bg-[#FDF5E3] border-[#F2D99C]'
                              : 'bg-white border-[#E2E8F0]'
                          }`}
                        >
                          <div className="flex justify-between text-[11px] text-[#52606D] mb-0.5">
                            <span className="font-semibold text-[#17202A]">
                              {m.senderName} {m.internal && '(Internal Note)'}
                            </span>
                            <span>{new Date(m.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-[#17202A] m-0">{m.body}</p>
                        </div>
                      ))}
                    </div>
                    <form onSubmit={handleSendMessage} className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={msgBody}
                          onChange={(e) => setMsgBody(e.target.value)}
                          placeholder={msgInternal ? 'Add internal officer note...' : 'Reply to citizen...'}
                          className="flex-1 px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm"
                        />
                        <Button type="submit" size="sm" aria-label="Send message">
                          <Send className="w-4 h-4" />
                        </Button>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-xs text-[#52606D] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={msgInternal}
                          onChange={(e) => setMsgInternal(e.target.checked)}
                          className="accent-[#0B3D5C]"
                        />
                        Save as internal note (hidden from citizen)
                      </label>
                    </form>
                  </div>

                  {/* Forward by Email */}
                  <form onSubmit={handleForward} className="p-4 rounded-lg border border-[#E2E8F0] space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52606D] flex items-center gap-1.5">
                      <Forward className="w-3.5 h-3.5" aria-hidden="true" /> Forward by Email (Expiring Media Links)
                    </h3>
                    <input
                      type="email"
                      required
                      value={forwardEmail}
                      onChange={(e) => setForwardEmail(e.target.value)}
                      placeholder="recipient@agency.gov"
                      className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm"
                    />
                    <input
                      type="text"
                      value={forwardNote}
                      onChange={(e) => setForwardNote(e.target.value)}
                      placeholder="Optional note..."
                      className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm"
                    />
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
