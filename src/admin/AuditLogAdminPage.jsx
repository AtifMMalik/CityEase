import React, { useEffect, useState } from 'react';
import { Card, ErrorBanner, LoadingState } from '../shared/components/UI';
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
      <div>
        <h1 className="text-2xl font-bold text-[#0B3D5C]">Audit Log</h1>
        <p className="text-sm text-[#52606D]">
          Tracks security events including Super Admin views of bribery reports, API key lifecycle, and status changes.
        </p>
      </div>

      <ErrorBanner message={error} />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="visually-hidden">System audit log</caption>
            <thead className="bg-[#F8FAFC] text-xs font-semibold text-[#52606D] uppercase tracking-wider border-b border-[#E2E8F0]">
              <tr>
                <th scope="col" className="px-4 py-3">Time</th>
                <th scope="col" className="px-4 py-3">Actor</th>
                <th scope="col" className="px-4 py-3">Action</th>
                <th scope="col" className="px-4 py-3">Resource</th>
                <th scope="col" className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {logs.map((l) => (
                <tr key={l._id} className={l.action?.startsWith('bribery.') ? 'bg-[#FDF5E3]/50' : 'hover:bg-[#F8FAFC]'}>
                  <td className="px-4 py-2.5 text-xs text-[#52606D] whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    <div className="font-medium text-[#17202A]">{l.actorName}</div>
                    <div className="text-[#52606D]">{l.actorRole}</div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-[#0B3D5C] font-medium">{l.action}</td>
                  <td className="px-4 py-2.5 text-xs text-[#52606D]">{l.resourceType}</td>
                  <td className="px-4 py-2.5 text-xs font-mono text-[#52606D] max-w-xs truncate">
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
