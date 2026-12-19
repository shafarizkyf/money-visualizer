import { useMemo, useState } from 'react';
import type { Transaction } from '../../../shared/types.js';
import { formatDateTime, formatMoney, sortTransactions, type SortDir, type SortKey } from '../lib.js';
import SortTh from './SortTh.js';

type TransactionModalProps = {
  title: string;
  subtitle: string;
  transactions: Transaction[];
  onClose: () => void;
};

type SortState = { key: SortKey; dir: SortDir };

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'date:desc', label: 'Newest first' },
  { value: 'date:asc', label: 'Oldest first' },
  { value: 'amount:desc', label: 'Amount: high to low' },
  { value: 'amount:asc', label: 'Amount: low to high' },
  { value: 'merchant:asc', label: 'Merchant A–Z' },
  { value: 'category:asc', label: 'Category A–Z' },
];

export default function TransactionModal({ title, subtitle, transactions, onClose }: TransactionModalProps) {
  const [sort, setSort] = useState<SortState>({ key: 'date', dir: 'desc' });
  const rows = useMemo(() => sortTransactions(transactions, sort.key, sort.dir), [transactions, sort]);
  const total = rows.reduce((sum, t) => sum + t.amount, 0);

  function sortBy(key: SortKey) {
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'date' || key === 'amount' ? 'desc' : 'asc' }
    );
  }

  function chooseSort(value: string) {
    const [key, dir] = value.split(':') as [SortKey, SortDir];
    setSort({ key, dir });
  }

  const header = (key: SortKey, label: string, num = false) => (
    <SortTh label={label} num={num} active={sort.key === key} dir={sort.dir} onSort={() => sortBy(key)} />
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="table-head">
          <h2>{title}</h2>
          <button type="button" className="ghost" onClick={onClose}>Close</button>
        </div>
        <p className="hint">
          {subtitle} · {rows.length} transactions · {formatMoney(total, 'IDR')} total
        </p>
        <div className="table-actions modal-sort">
          <select
            className="sort-select"
            aria-label="Sort transactions"
            value={`${sort.key}:${sort.dir}`}
            onChange={(e) => chooseSort(e.target.value)}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <table className="tx-table">
          <thead>
            <tr>
              {header('date', 'Date')}
              {header('merchant', 'Merchant')}
              {header('account', 'Account')}
              {header('category', 'Category')}
              {header('amount', 'Amount', true)}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id}>
                <td>{formatDateTime(t.date)}</td>
                <td>{t.merchant}</td>
                <td>{t.account}</td>
                <td><span className="tag">{t.category}</span></td>
                <td className="num">{formatMoney(t.amount, t.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="tx-cards">
          {rows.map((t) => (
            <li key={t.id} className="tx-card">
              <div className="tx-top">
                <span className="tx-merchant">{t.merchant}</span>
                <span className="tx-amount">{formatMoney(t.amount, t.currency)}</span>
              </div>
              <div className="tx-meta">{formatDateTime(t.date)}</div>
              <div className="tx-bottom">
                <span className="tag">{t.category}</span>
                <span className="tx-meta">{t.account}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
