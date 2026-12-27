import { useEffect, useState } from 'react';
import { Card, PageHeader, ErrorBanner, LoadingState } from '../shared/components/UI';
import api from '../api/client';

export default function AuditLogAdminPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Audit Log | CityEase Admin';
    api
      .get('/api/admin/audit-logs')
      .then(({ data }) => setLogs(data.logs || []))
      .catch((err) => setError(err.response?.data?.error || 'Could not load audit logs.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Loading audit log..." />;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Security & Governance"
        title="Audit Log"
        description="Tracks security events including Super Admin views of bribery reports, API key lifecycle, and status changes."
      />

      <ErrorBanner message={error} />

      <Card className="overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label="System audit log table"
          className="responsive-table-wrap stack-on-narrow thin-scroll"
        >
          <table className="text-left text-sm">
            <thead className="bg-surface-subtle text-[11px] font-mono font-semibold text-muted uppercase tracking-wider">
              <tr>
                <th scope="col" className="px-4 py-3 border-b border-border">Time</th>
                <th scope="col" className="px-4 py-3 border-b border-border">Actor</th>
                <th scope="col" className="px-4 py-3 border-b border-border">Action</th>
                <th scope="col" className="px-4 py-3 border-b border-border">Resource</th>
                <th scope="col" className="px-4 py-3 border-b border-border">Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr
                  key={l._id}
                  className={l.action?.startsWith('bribery.') ? 'bg-warning-soft/60' : 'hover:bg-surface-subtle'}
                >
                  <td data-label="Time" className="px-4 py-2.5 text-xs font-mono tabular-nums text-muted whitespace-nowrap border-b border-border">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td data-label="Actor" className="px-4 py-2.5 text-xs border-b border-border">
                    <div className="font-semibold text-text">{l.actorName}</div>
                    <div className="text-muted">{l.actorRole}</div>
                  </td>
                  <td data-label="Action" className="px-4 py-2.5 font-mono text-xs text-primary font-semibold border-b border-border">
                    {l.action}
                  </td>
                  <td data-label="Resource" className="px-4 py-2.5 text-xs text-muted border-b border-border">
                    {l.resourceType}
                  </td>
                  <td data-label="Details" className="px-4 py-2.5 text-xs font-mono text-muted max-w-xs truncate border-b border-border">
                    {JSON.stringify(l.details || {})}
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
