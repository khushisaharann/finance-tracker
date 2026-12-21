import { useCallback, useEffect, useMemo, useState } from 'react';
import { FixedSizeList } from 'react-window';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import TransactionForm from '../components/TransactionForm.jsx';
import TransactionRow from '../components/TransactionRow.jsx';

const PAGE_SIZE = 50;
const ROW_HEIGHT = 52;
const LIST_HEIGHT = 480;
const emptyFilters = { search: '', type: '', categoryId: '', from: '', to: '' };

export default function Transactions() {
  const { token, role, logout } = useAuth();
  const canWrite = role === 'admin' || role === 'user';
  const isAdmin = role === 'admin';

  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], totalPages: 1, total: 0 });
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleAuthError = useCallback(
    (err) => {
      if (err.status === 401) logout();
      else setError(err.message);
    },
    [logout]
  );

  // Categories are cached on the server for 1 hour, so this runs once per visit.
  useEffect(() => {
    api('/categories', { token })
      .then((data) => setCategories(data.data))
      .catch(handleAuthError);
  }, [token, handleAuthError]);

  // Debounce the search box so the API is not called on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [filters.search]);

  useEffect(() => {
    const params = new URLSearchParams({ page, limit: PAGE_SIZE });
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (filters.type) params.set('type', filters.type);
    if (filters.categoryId) params.set('categoryId', filters.categoryId);
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);

    let active = true;
    setLoading(true);
    api(`/transactions?${params}`, { token })
      .then((data) => active && setResult(data))
      .catch((err) => active && handleAuthError(err))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page, debouncedSearch, filters.type, filters.categoryId, filters.from, filters.to, token, refreshKey, handleAuthError]);

  const handleFilterChange = useCallback((e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
    if (name !== 'search') setPage(1);
  }, []);

  const handleClearFilters = useCallback(() => {
    setFilters(emptyFilters);
    setPage(1);
  }, []);

  const handleSave = useCallback(
    async (payload) => {
      if (editing) {
        await api(`/transactions/${editing.id}`, { method: 'PUT', body: payload, token });
        setEditing(null);
      } else {
        await api('/transactions', { method: 'POST', body: payload, token });
      }
      setRefreshKey((k) => k + 1);
    },
    [editing, token]
  );

  const handleEdit = useCallback((transaction) => {
    setEditing(transaction);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleDelete = useCallback(
    async (transaction) => {
      if (!window.confirm(`Delete "${transaction.description || transaction.category}"?`)) return;
      try {
        await api(`/transactions/${transaction.id}`, { method: 'DELETE', token });
        setSelected((current) => (current?.id === transaction.id ? null : current));
        setRefreshKey((k) => k + 1);
      } catch (err) {
        handleAuthError(err);
      }
    },
    [token, handleAuthError]
  );

  const handleSelect = useCallback((transaction) => setSelected(transaction), []);
  const handleCancelEdit = useCallback(() => setEditing(null), []);

  // Totals for the rows currently shown, memoized so they are not recalculated on unrelated renders.
  const pageTotals = useMemo(
    () =>
      result.data.reduce(
        (acc, t) => {
          acc[t.type] += Number(t.amount);
          return acc;
        },
        { income: 0, expense: 0 }
      ),
    [result.data]
  );

  // Items passed to the virtual list; memoized so rows only re-render when something they use changes.
  const listData = useMemo(
    () => ({
      items: result.data,
      canWrite,
      isAdmin,
      selectedId: selected?.id,
      onSelect: handleSelect,
      onEdit: handleEdit,
      onDelete: handleDelete,
    }),
    [result.data, canWrite, isAdmin, selected, handleSelect, handleEdit, handleDelete]
  );

  return (
    <div className="page">
      <div className="page-header">
        <h1>Transactions</h1>
        <span className="muted">{result.total} total</span>
      </div>

      <TransactionForm
        key={editing?.id ?? 'new'}
        categories={categories}
        initial={editing}
        disabled={!canWrite}
        onSave={handleSave}
        onCancel={handleCancelEdit}
      />

      <section className="card">
        <div className="filters">
          <input name="search" placeholder="Search description" value={filters.search} onChange={handleFilterChange} />
          <select name="type" value={filters.type} onChange={handleFilterChange}>
            <option value="">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
          <select name="categoryId" value={filters.categoryId} onChange={handleFilterChange}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input name="from" type="date" value={filters.from} onChange={handleFilterChange} aria-label="From date" />
          <input name="to" type="date" value={filters.to} onChange={handleFilterChange} aria-label="To date" />
          <button type="button" className="secondary" onClick={handleClearFilters}>Clear</button>
        </div>

        <p className="muted totals">
          This page: income <span className="income">₹{pageTotals.income.toFixed(2)}</span> · expenses{' '}
          <span className="expense">₹{pageTotals.expense.toFixed(2)}</span>
        </p>

        {error && <p className="error">{error}</p>}

        <div className="tx-header" role="row">
          <span>Date</span><span>Description</span><span>Category</span>
          {isAdmin && <span>Owner</span>}
          <span>Amount</span><span>Actions</span>
        </div>

        {result.data.length === 0 && !loading ? (
          <p className="muted empty">No transactions found.</p>
        ) : (
          <FixedSizeList
            height={Math.min(LIST_HEIGHT, result.data.length * ROW_HEIGHT)}
            itemCount={result.data.length}
            itemSize={ROW_HEIGHT}
            width="100%"
            itemData={listData}
          >
            {TransactionRow}
          </FixedSizeList>
        )}

        <div className="pagination">
          <button type="button" className="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span>Page {page} of {result.totalPages}</span>
          <button type="button" className="secondary" disabled={page >= result.totalPages || loading} onClick={() => setPage((p) => p + 1)}>
            Next
          </button>
        </div>
      </section>

      {selected && (
        <section className="card details">
          <h2>Transaction details</h2>
          <dl>
            <dt>Type</dt><dd>{selected.type}</dd>
            <dt>Amount</dt><dd>₹{Number(selected.amount).toFixed(2)}</dd>
            <dt>Category</dt><dd>{selected.category}</dd>
            <dt>Date</dt><dd>{selected.date}</dd>
            <dt>Description</dt><dd>{selected.description || '-'}</dd>
            {isAdmin && (<><dt>Owner</dt><dd>{selected.owner}</dd></>)}
          </dl>
          <button type="button" className="secondary" onClick={() => setSelected(null)}>Close</button>
        </section>
      )}
    </div>
  );
}
