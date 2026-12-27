import React, { useEffect, useState, useCallback } from 'react';
import { KeyRound, Plus, ExternalLink, Copy, Ban } from 'lucide-react';
import { Card, Button, ErrorBanner } from '../shared/components/UI';
import { API_BASE } from '../shared/constants';
import api from '../api/client';

export default function ApiAccessAdminPage() {
  const [keys, setKeys] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [depts, setDepts] = useState([]);
  const [name, setName] = useState('');
  const [deptId, setDeptId] = useState('');
  const [newSecret, setNewSecret] = useState('');
  const [hookUrl, setHookUrl] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [kRes, wRes, dRes] = await Promise.all([
        api.get('/api/admin/api-keys'),
        api.get('/api/admin/webhooks'),
        api.get('/api/admin/departments'),
      ]);
      setKeys(kRes.data.apiKeys || []);
      setWebhooks(wRes.data.webhooks || []);
      const dList = dRes.data.departments || [];
      setDepts(dList);
      if (!deptId && dList.length > 0) setDeptId(dList[0]._id);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load API access data.');
    }
  }, [deptId]);

  useEffect(() => {
    document.title = 'API Access | CityEase Admin';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateKey = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/api/admin/api-keys', { name, departmentId: deptId });
      setNewSecret(data.secret);
      setName('');
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not generate key.');
    }
  };

  const handleRevoke = async (id) => {
    await api.patch(`/api/admin/api-keys/${id}/revoke`);
    load();
  };

  const handleAddWebhook = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/webhooks', { departmentId: deptId, url: hookUrl });
      setHookUrl('');
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not register webhook.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#0B3D5C]">Integration API & Webhooks</h1>
          <p className="text-sm text-[#52606D]">
            Scoped, hashed, revocable API keys for <code className="font-mono">/api/v1/gov</code>.
          </p>
        </div>
        <a
          href={`${API_BASE}/api/docs`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white text-sm font-medium text-[#0B3D5C] hover:bg-[#EBF2F6]"
        >
          <ExternalLink className="w-4 h-4" aria-hidden="true" />
          OpenAPI Docs (/api/docs)
        </a>
      </div>

      <ErrorBanner message={error} />

      {newSecret && (
        <Card className="p-4 border-[#9ADACD] bg-[#E6F6F3] space-y-2">
          <div className="text-xs font-semibold text-[#0B6E5F] uppercase">
            New API Key Created — Copy Now (shown only once)
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 px-3 py-2 rounded bg-white border border-[#9ADACD] font-mono text-xs break-all">
              {newSecret}
            </code>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => navigator.clipboard?.writeText(newSecret)}
            >
              <Copy className="w-4 h-4" aria-hidden="true" /> Copy
            </Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#17202A] flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-[#0B3D5C]" aria-hidden="true" /> Department API Keys
          </h2>
          <form onSubmit={handleCreateKey} className="space-y-2.5">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Key label (e.g. Municipal ERP Sync)"
              className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm"
            />
            <div className="flex gap-2">
              <select value={deptId} onChange={(e) => setDeptId(e.target.value)} className="flex-1 px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white">
                {depts.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
              <Button type="submit" size="sm">
                <Plus className="w-4 h-4" aria-hidden="true" /> Create Key
              </Button>
            </div>
          </form>

          <div className="divide-y divide-[#E2E8F0]">
            {keys.map((k) => (
              <div key={k._id} className="py-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-[#17202A]">{k.name}</div>
                  <div className="font-mono text-[#52606D]">{k.prefix}•••• · {k.departmentId?.code}</div>
                </div>
                {k.revoked ? (
                  <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[#52606D] font-semibold">Revoked</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleRevoke(k._id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#F2B8BA] text-[#8E2226] hover:bg-[#FCEBEC] cursor-pointer"
                  >
                    <Ban className="w-3 h-3" /> Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#17202A]">HMAC-Signed Webhooks</h2>
          <form onSubmit={handleAddWebhook} className="flex gap-2">
            <input
              type="url"
              required
              value={hookUrl}
              onChange={(e) => setHookUrl(e.target.value)}
              placeholder="https://agency.example/webhooks/cityease"
              className="flex-1 px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm"
            />
            <Button type="submit" size="sm">Register</Button>
          </form>
          <p className="text-xs text-[#52606D]">
            Events: <code className="font-mono">report.created</code>, <code className="font-mono">report.updated</code>,{' '}
            <code className="font-mono">corridor.started</code>, <code className="font-mono">corridor.ended</code>. Signed with <code className="font-mono">X-CityEase-Signature</code> (3 retries).
          </p>
          <div className="divide-y divide-[#E2E8F0]">
            {webhooks.length === 0 ? (
              <p className="text-xs text-[#52606D] py-4">No webhooks registered yet.</p>
            ) : (
              webhooks.map((w) => (
                <div key={w._id} className="py-2.5 text-xs">
                  <div className="font-mono text-[#0B3D5C] truncate">{w.url}</div>
                  <div className="text-[#52606D]">{w.departmentId?.code} · {w.deliveries?.length || 0} recent delivery attempt(s)</div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
