import { useMemo, useState } from 'react';
import type { Transaction } from '../../../shared/types.js';
import { formatDateTime, formatMoney, sortTransactions, type SortDir, type SortKey } from '../lib.js';

const PAGE_SIZE = 25;

type Column = { key: SortKey; label: string; num?: boolean };

const COLUMNS: Column[] = [
  { key: 'date', label: 'Date' },
  { key: 'merchant', label: 'Merchant' },
  { key: 'category', label: 'Category' },
  { key: 'account', label: 'Account' },
  { key: 'amount', label: 'Amount', num: true },
];

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'date:desc', label: 'Newest first' },
  { value: 'date:asc', label: 'Oldest first' },
  { value: 'amount:desc', label: 'Amount: high to low' },
  { value: 'amount:asc', label: 'Amount: low to high' },
  { value: 'merchant:asc', label: 'Merchant A–Z' },
  { value: 'category:asc', label: 'Category A–Z' },
];

type SortState = { key: SortKey; dir: SortDir };

type TransactionsProps = {
  transactions: Transaction[];
};

export default function Transactions({ transactions }: TransactionsProps) {
  const [sort, setSort] = useState<SortState>({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => sortTransactions(transactions, sort.key, sort.dir), [transactions, sort]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const rows = sorted.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  function toggleSort(key: SortKey) {
    setPage(0);
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'date' || key === 'amount' ? 'desc' : 'asc' }
    );
  }

  function chooseSort(value: string) {
    const [key, dir] = value.split(':') as [SortKey, SortDir];
    setPage(0);
    setSort({ key, dir });
  }

  function exportCsv() {
    const header = ['date', 'reference_id', 'merchant', 'recipient', 'category', 'account', 'currency', 'amount'];
    const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = sorted.map((t) =>
      [t.date, t.referenceId, t.merchant, t.recipient, t.category, t.account, t.currency, t.amount].map(escape).join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="panel">
      <div className="table-head">
        <h2>{sorted.length} transactions</h2>
        <div className="table-actions">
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
          <button type="button" onClick={exportCsv} disabled={!sorted.length}>Export CSV</button>
        </div>
      </div>

      <table className="tx-table">
        <thead>
          <tr>
            {COLUMNS.map((c) => (
              <th key={c.key} className={c.num ? 'num' : ''} onClick={() => toggleSort(c.key)}>
                {c.label}
                {sort.key === c.key && (sort.dir === 'asc' ? ' ▲' : ' ▼')}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} title={`${t.recipient}\nRef ${t.referenceId}`}>
              <td>{formatDateTime(t.date)}</td>
              <td>{t.merchant}</td>
              <td><span className="tag">{t.category}</span></td>
              <td>{t.account}</td>
              <td className="num">{formatMoney(t.amount, t.currency)}</td>
            </tr>
          ))}
          {!rows.length && (
            <tr><td colSpan={COLUMNS.length} className="empty">No transactions match these filters.</td></tr>
          )}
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
        {!rows.length && <li className="empty">No transactions match these filters.</li>}
      </ul>

      <div className="pager">
        <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
        <span>Page {current + 1} of {pageCount}</span>
        <button type="button" disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)}>Next</button>
      </div>
    </section>
  );
}
