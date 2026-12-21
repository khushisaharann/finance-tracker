import { memo } from 'react';

// One row of the virtualized list. Memoized so scrolling does not re-render unchanged rows.
function TransactionRow({ index, style, data }) {
  const { items, canWrite, isAdmin, selectedId, onSelect, onEdit, onDelete } = data;
  const t = items[index];
  const amountClass = t.type === 'income' ? 'income' : 'expense';
  const sign = t.type === 'income' ? '+' : '-';

  return (
    <div
      style={style}
      className={`tx-row ${selectedId === t.id ? 'selected' : ''}`}
      onClick={() => onSelect(t)}
      role="row"
    >
      <span className="tx-date">{t.date}</span>
      <span className="tx-desc">{t.description || <em className="muted">No description</em>}</span>
      <span className="tx-cat">{t.category}</span>
      {isAdmin && <span className="tx-owner muted">{t.owner}</span>}
      <span className={`tx-amount ${amountClass}`}>{sign}₹{Number(t.amount).toFixed(2)}</span>
      <span className="tx-actions" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="small secondary" disabled={!canWrite} onClick={() => onEdit(t)}>Edit</button>
        <button type="button" className="small danger" disabled={!canWrite} onClick={() => onDelete(t)}>Delete</button>
      </span>
    </div>
  );
}

export default memo(TransactionRow);
