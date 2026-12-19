import { useMemo } from 'react';
import type { Transaction } from '../../../shared/types.js';
import { formatDateTime, formatMoney } from '../lib.js';

type MerchantDetailProps = {
  merchant: string;
  transactions: Transaction[];
  onClose: () => void;
};

export default function MerchantDetail({ merchant, transactions, onClose }: MerchantDetailProps) {
  const rows = useMemo(
    () => transactions.filter((t) => t.merchant === merchant && t.currency === 'IDR').sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, merchant]
  );
  const total = rows.reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="table-head">
          <h2>{merchant}</h2>
          <button type="button" className="ghost" onClick={onClose}>Close</button>
        </div>
        <p className="hint">
          {rows.length} visits · {formatMoney(total, 'IDR')} total (matches the current filters)
        </p>
        <table className="tx-table">
          <thead>
            <tr><th>Date</th><th>Account</th><th>Category</th><th>Reference</th><th className="num">Amount</th></tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id}>
                <td>{formatDateTime(t.date)}</td>
                <td>{t.account}</td>
                <td><span className="tag">{t.category}</span></td>
                <td className="muted">{t.referenceId}</td>
                <td className="num">{formatMoney(t.amount, t.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="tx-cards">
          {rows.map((t) => (
            <li key={t.id} className="tx-card">
              <div className="tx-top">
                <span className="tx-meta">{formatDateTime(t.date)}</span>
                <span className="tx-amount">{formatMoney(t.amount, t.currency)}</span>
              </div>
              <div className="tx-bottom">
                <span className="tag">{t.category}</span>
                <span className="tx-meta">{t.account}</span>
              </div>
              <div className="muted">Ref {t.referenceId}</div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
