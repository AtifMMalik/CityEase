import React, { useEffect, useState, useCallback } from 'react';
import { Plus } from 'lucide-react';
import { Card, Button, NativeDialog, ErrorBanner, LoadingState } from '../shared/components/UI';
import { ROLE_LABELS } from '../shared/constants';
import api from '../api/client';

export default function UsersAdminPage() {
  const [users, setUsers] = useState([]);
  const [depts, setDepts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('CityEase@123');
  const [role, setRole] = useState('municipal_officer');
  const [departmentId, setDepartmentId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, dRes] = await Promise.all([api.get('/api/admin/users'), api.get('/api/admin/departments')]);
      setUsers(uRes.data.users || []);
      setDepts(dRes.data.departments || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Users | CityEase Admin';
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/users', { name, email, password, role, departmentId: departmentId || null });
      setModalOpen(false);
      setName('');
      setEmail('');
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not create user.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#0B3D5C]">Users & Roles</h1>
          <p className="text-sm text-[#52606D]">Manage server-enforced RBAC across citizen and official accounts.</p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="w-4 h-4" aria-hidden="true" /> Add Official
        </Button>
      </div>

      <ErrorBanner message={error} />

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState label="Loading users..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="visually-hidden">System users and roles</caption>
              <thead className="bg-[#F8FAFC] text-xs font-semibold text-[#52606D] uppercase tracking-wider border-b border-[#E2E8F0]">
                <tr>
                  <th scope="col" className="px-4 py-3">Name</th>
                  <th scope="col" className="px-4 py-3">Contact</th>
                  <th scope="col" className="px-4 py-3">Role</th>
                  <th scope="col" className="px-4 py-3">Department</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-medium text-[#17202A]">
                      {u.name}
                      {u.isSimulated && (
                        <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#EBF2F6] text-[#0B3D5C]">SIM</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#52606D]">{u.email || u.phone || '—'}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex px-2 py-0.5 rounded bg-[#EBF2F6] text-[#0B3D5C] text-xs font-medium">
                        {ROLE_LABELS[u.role] || u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#52606D]">{u.departmentId?.name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <NativeDialog open={modalOpen} onClose={() => setModalOpen(false)} title="Create Official Account" titleId="add-user-title" maxWidth="max-w-md">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label htmlFor="u-name" className="block text-xs font-medium text-[#17202A] mb-1">Full name</label>
            <input id="u-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm" />
          </div>
          <div>
            <label htmlFor="u-email" className="block text-xs font-medium text-[#17202A] mb-1">Email</label>
            <input id="u-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm" />
          </div>
          <div>
            <label htmlFor="u-pass" className="block text-xs font-medium text-[#17202A] mb-1">Temporary Password</label>
            <input id="u-pass" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm" />
          </div>
          <div>
            <label htmlFor="u-role" className="block text-xs font-medium text-[#17202A] mb-1">Role</label>
            <select id="u-role" value={role} onChange={(e) => setRole(e.target.value)} className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white">
              {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="u-dept" className="block text-xs font-medium text-[#17202A] mb-1">Department</label>
            <select id="u-dept" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white">
              <option value="">None</option>
              {depts.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>
          <Button type="submit" className="w-full">Create Account</Button>
        </form>
      </NativeDialog>
    </div>
  );
}
