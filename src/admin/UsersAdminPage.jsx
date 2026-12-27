import { useEffect, useState, useCallback } from 'react';
import { Plus } from 'lucide-react';
import { Card, PageHeader, Button, NativeDialog, ErrorBanner, LoadingState } from '../shared/components/UI';
import { ROLE_LABELS } from '../shared/constants';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

export default function UsersAdminPage() {
  const { user } = useAuth();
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
      <PageHeader
        eyebrow="Administration"
        title="Users & Roles"
        description="Manage server-enforced RBAC across citizen and official accounts."
        action={
          user?.role === 'super_admin' ? (
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" aria-hidden="true" /> Add Official
            </Button>
          ) : null
        }
      />

      <ErrorBanner message={error} />

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState label="Loading users..." />
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Users and roles table"
            className="responsive-table-wrap stack-on-narrow thin-scroll"
          >
            <table className="text-left text-sm">
              <thead className="bg-surface-subtle text-[11px] font-mono font-semibold text-muted uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-5 py-3 border-b border-border">Name</th>
                  <th scope="col" className="px-5 py-3 border-b border-border">Contact</th>
                  <th scope="col" className="px-5 py-3 border-b border-border">Role</th>
                  <th scope="col" className="px-5 py-3 border-b border-border">Department</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-surface-subtle transition-colors">
                    <td data-label="Name" className="px-5 py-3 font-semibold text-text border-b border-border">
                      <span>{u.name}</span>
                      {u.isSimulated && (
                        <span className="ml-2 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md bg-primary-soft border border-primary-soft-border text-primary">
                          SIM
                        </span>
                      )}
                    </td>
                    <td data-label="Contact" className="px-5 py-3 text-xs font-mono text-muted border-b border-border">
                      {u.email || u.phone || '—'}
                    </td>
                    <td data-label="Role" className="px-5 py-3 border-b border-border">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full bg-primary-soft border border-primary-soft-border text-primary text-xs font-semibold">
                        {ROLE_LABELS[u.role] || u.role}
                      </span>
                    </td>
                    <td data-label="Department" className="px-5 py-3 text-xs text-muted border-b border-border">
                      {u.departmentId?.name || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <NativeDialog open={modalOpen} onClose={() => setModalOpen(false)} title="Create Official Account" titleId="add-user-title" maxWidth="max-w-md">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label htmlFor="u-name" className="block text-xs font-semibold text-text mb-1">Full name</label>
            <input id="u-name" required value={name} onChange={(e) => setName(e.target.value)} className="control-compact w-full" />
          </div>
          <div>
            <label htmlFor="u-email" className="block text-xs font-semibold text-text mb-1">Email</label>
            <input id="u-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="control-compact w-full" />
          </div>
          <div>
            <label htmlFor="u-pass" className="block text-xs font-semibold text-text mb-1">Temporary Password</label>
            <input id="u-pass" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="control-compact w-full" />
          </div>
          <div>
            <label htmlFor="u-role" className="block text-xs font-semibold text-text mb-1">Role</label>
            <select id="u-role" value={role} onChange={(e) => setRole(e.target.value)} className="control-compact w-full">
              {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="u-dept" className="block text-xs font-semibold text-text mb-1">Department</label>
            <select id="u-dept" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="control-compact w-full">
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
