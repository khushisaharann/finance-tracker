import { useCallback, useMemo, useState } from 'react';

const emptyForm = (today) => ({
  type: 'expense',
  amount: '',
  categoryId: '',
  description: '',
  date: today,
});

// Add/edit form. Its buttons are disabled for users without write permission.
export default function TransactionForm({ categories, initial, disabled, onSave, onCancel }) {
  // Local date in YYYY-MM-DD form (toISOString would use UTC and can show yesterday in India).
  const today = useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const [form, setForm] = useState(() =>
    initial
      ? { ...initial, categoryId: String(initial.categoryId), amount: String(initial.amount) }
      : emptyForm(today)
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Only show categories matching the chosen type.
  const availableCategories = useMemo(
    () => categories.filter((c) => c.type === form.type),
    [categories, form.type]
  );

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'type') next.categoryId = '';
      return next;
    });
  }, []);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      setError('');
      setSaving(true);
      try {
        await onSave({
          type: form.type,
          amount: Number(form.amount),
          categoryId: Number(form.categoryId),
          description: form.description,
          date: form.date,
        });
        if (!initial) setForm(emptyForm(today));
      } catch (err) {
        setError(err.message);
      } finally {
        setSaving(false);
      }
    },
    [form, onSave, initial, today]
  );

  const handleCancel = useCallback(() => onCancel?.(), [onCancel]);

  return (
    <form className="card transaction-form" onSubmit={handleSubmit}>
      <h2>{initial ? 'Edit transaction' : 'Add transaction'}</h2>
      {error && <p className="error">{error}</p>}
      <fieldset disabled={disabled} className="form-grid">
        <label>
          Type
          <select name="type" value={form.type} onChange={handleChange}>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </label>
        <label>
          Amount
          <input name="amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={handleChange} required />
        </label>
        <label>
          Category
          <select name="categoryId" value={form.categoryId} onChange={handleChange} required>
            <option value="">Select...</option>
            {availableCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>
          Date
          <input name="date" type="date" value={form.date} onChange={handleChange} required />
        </label>
        <label className="span-2">
          Description
          <input name="description" maxLength={255} value={form.description} onChange={handleChange} />
        </label>
      </fieldset>
      <div className="form-actions">
        <button type="submit" disabled={disabled || saving}>
          {saving ? 'Saving...' : initial ? 'Update' : 'Add'}
        </button>
        {initial && (
          <button type="button" className="secondary" onClick={handleCancel}>Cancel</button>
        )}
        {disabled && <span className="muted">Read-only accounts cannot add or edit transactions.</span>}
      </div>
    </form>
  );
}
