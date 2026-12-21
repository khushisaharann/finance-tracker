import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const ROLES = ['admin', 'user', 'read-only'];

export default function Users() {
  const { token, user: me, logout } = useAuth();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadUsers = useCallback(async () => {
    try {
      const data = await api('/users', { token });
      setUsers(data.data);
    } catch (err) {
      if (err.status === 401) logout();
      else setError(err.message);
    }
  }, [token, logout]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleRoleChange = useCallback(
    async (userId, role) => {
      setError('');
      setNotice('');
      try {
        const data = await api(`/users/${userId}/role`, { method: 'PATCH', body: { role }, token });
        setNotice(data.message);
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: data.user.role } : u)));
      } catch (err) {
        setError(err.message);
      }
    },
    [token]
  );

  return (
    <div className="page">
      <div className="page-header">
        <h1>Users</h1>
      </div>
      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}
      <section className="card">
        <table>
          <thead>
            <tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.id}</td>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>
                  <select
                    value={u.role}
                    disabled={u.id === me?.id}
                    onChange={(e) => handleRoleChange(u.id, e.target.value)}
                    aria-label={`Role for ${u.email}`}
                  >
                    {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
