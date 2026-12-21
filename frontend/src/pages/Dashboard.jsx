import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PIE_COLORS = ['#4f46e5', '#0ea5e9', '#22c55e', '#f59e0b', '#ef4444', '#a855f7', '#14b8a6', '#64748b'];
const currency = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export default function Dashboard() {
  const { token, logout } = useAuth();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [analytics, setAnalytics] = useState(null);
  const [meta, setMeta] = useState({ cached: false, ms: 0 });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const started = performance.now();
    setLoading(true);
    setError('');
    api(`/analytics?year=${year}`, { token })
      .then((data) => {
        if (!active) return;
        setAnalytics(data);
        setMeta({ cached: data.cached, ms: Math.round(performance.now() - started) });
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) return logout();
        setError(err.message);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [year, token, logout]);

  // Totals and averages are derived values, so they are memoized and only recalculated when data changes.
  const stats = useMemo(() => {
    const monthly = analytics?.monthly ?? [];
    const income = monthly.reduce((sum, m) => sum + m.income, 0);
    const expense = monthly.reduce((sum, m) => sum + m.expense, 0);
    const expenseMonths = monthly.filter((m) => m.expense > 0).length;
    const incomeMonths = monthly.filter((m) => m.income > 0).length;
    return {
      income,
      expense,
      balance: income - expense,
      avgExpense: expenseMonths ? expense / expenseMonths : 0,
      avgIncome: incomeMonths ? income / incomeMonths : 0,
    };
  }, [analytics]);

  const monthlyChart = useMemo(
    () => (analytics?.monthly ?? []).map((m) => ({ name: MONTH_NAMES[m.month - 1], income: m.income, expense: m.expense })),
    [analytics]
  );

  const categoryChart = useMemo(() => analytics?.byCategory ?? [], [analytics]);
  const years = [currentYear, currentYear - 1, currentYear - 2];

  return (
    <div className="page">
      <div className="page-header">
        <h1>Dashboard</h1>
        <label className="inline">
          Year
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">Loading analytics...</p>}

      <div className="stat-grid">
        <div className="card stat"><span>Total income</span><strong className="income">{currency(stats.income)}</strong></div>
        <div className="card stat"><span>Total expenses</span><strong className="expense">{currency(stats.expense)}</strong></div>
        <div className="card stat"><span>Balance</span><strong>{currency(stats.balance)}</strong></div>
        <div className="card stat"><span>Avg. monthly expense</span><strong>{currency(stats.avgExpense)}</strong></div>
        <div className="card stat"><span>Avg. monthly income</span><strong>{currency(stats.avgIncome)}</strong></div>
        <div className="card stat">
          <span>Response</span>
          <strong>{meta.ms} ms</strong>
          <small className="muted">{meta.cached ? 'Served from Redis cache' : 'Computed from PostgreSQL'}</small>
        </div>
      </div>

      <div className="chart-grid">
        <section className="card">
          <h2>Category breakdown (expenses)</h2>
          <div className="chart">
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={categoryChart} dataKey="total" nameKey="category" outerRadius={100} label>
                  {categoryChart.map((entry, i) => (
                    <Cell key={entry.category} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => currency(value)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <h2>Monthly trend</h2>
          <div className="chart">
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={monthlyChart}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(value) => currency(value)} />
                <Legend />
                <Line type="monotone" dataKey="income" stroke="#22c55e" />
                <Line type="monotone" dataKey="expense" stroke="#ef4444" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card wide">
          <h2>Income vs expenses by month</h2>
          <div className="chart">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={monthlyChart}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(value) => currency(value)} />
                <Legend />
                <Bar dataKey="income" fill="#22c55e" />
                <Bar dataKey="expense" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
