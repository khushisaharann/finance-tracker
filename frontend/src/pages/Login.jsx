import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const DEMO_ACCOUNTS = [
  { role: 'admin', email: 'admin@demo.com', password: 'Admin@123' },
  { role: 'user', email: 'user@demo.com', password: 'User@123' },
  { role: 'read-only', email: 'readonly@demo.com', password: 'ReadOnly@123' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(form.email, form.password);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={handleSubmit}>
        <h1>Log in</h1>
        {error && <p className="error">{error}</p>}
        <label>
          Email
          <input name="email" type="email" value={form.email} onChange={handleChange} required />
        </label>
        <label>
          Password
          <input name="password" type="password" value={form.password} onChange={handleChange} required />
        </label>
        <button type="submit" disabled={submitting}>{submitting ? 'Logging in...' : 'Log in'}</button>
        <p className="muted">No account? <Link to="/register">Register</Link></p>

        <details className="demo-box">
          <summary>Demo accounts</summary>
          <ul>
            {DEMO_ACCOUNTS.map((account) => (
              <li key={account.role}>
                <strong>{account.role}:</strong> {account.email} / {account.password}
              </li>
            ))}
          </ul>
        </details>
      </form>
    </div>
  );
}
