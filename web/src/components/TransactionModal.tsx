import { useMemo } from 'react';
import type { Transaction } from '../../../shared/types.js';
import { formatDateTime, formatMoney } from '../lib.js';

type TransactionModalProps = {
  title: string;
  subtitle: string;
  transactions: Transaction[];
  onClose: () => void;
};

export default function TransactionModal({ title, subtitle, transactions, onClose }: TransactionModalProps) {
  const rows = useMemo(() => [...transactions].sort((a, b) => b.date.localeCompare(a.date)), [transactions]);
  const total = rows.reduce((sum, t) => sum + t.amount, 0);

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
        <table className="tx-table">
          <thead>
            <tr><th>Date</th><th>Merchant</th><th>Account</th><th>Category</th><th className="num">Amount</th></tr>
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
