import { useMemo, useState } from 'react';
import type { Transaction } from '../../../shared/types.js';
import { formatMoney, nextSort, sortRows, type SortDir, type TableSort } from '../lib.js';
import SortTh from './SortTh.js';

type Group = { merchant: string; count: number; total: number };
type GroupKey = 'merchant' | 'visits' | 'total';

const GETTERS: Record<GroupKey, (g: Group) => string | number> = {
  merchant: (g) => g.merchant.toLowerCase(),
  visits: (g) => g.count,
  total: (g) => g.total,
};

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'total:desc', label: 'Total: high to low' },
  { value: 'total:asc', label: 'Total: low to high' },
  { value: 'visits:desc', label: 'Visits: most' },
  { value: 'visits:asc', label: 'Visits: fewest' },
  { value: 'merchant:asc', label: 'Merchant A–Z' },
];

type ReviewProps = {
  transactions: Transaction[];
  fallback: string;
  onShow: (merchant: string) => void;
};

export default function Review({ transactions, fallback, onShow }: ReviewProps) {
  const [sort, setSort] = useState<TableSort<GroupKey>>({ key: 'total', dir: 'desc' });

  const groups = useMemo(() => {
    const map = new Map<string, Group>();
    for (const t of transactions) {
      if (t.category !== fallback || t.currency !== 'IDR') continue;
      const entry = map.get(t.merchant) ?? { merchant: t.merchant, count: 0, total: 0 };
      entry.count += 1;
      entry.total += t.amount;
      map.set(t.merchant, entry);
    }
    return sortRows([...map.values()], sort, GETTERS);
  }, [transactions, fallback, sort]);

  const sortBy = (key: GroupKey, firstDir: SortDir) => () => setSort((s) => nextSort(s, key, firstDir));

  function chooseSort(value: string) {
    const [key, dir] = value.split(':') as [GroupKey, SortDir];
    setSort({ key, dir });
  }

  return (
    <section className="panel">
      <div className="table-head">
        <h2>Uncategorized merchants</h2>
        {!!groups.length && (
          <select
            className="sort-select"
            aria-label="Sort merchants"
            value={`${sort.key}:${sort.dir}`}
            onChange={(e) => chooseSort(e.target.value)}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        )}
      </div>
      <p className="hint">
        Add a keyword from these names to a rule in <code>config/categories.json</code>, then restart the server.
      </p>

      {!groups.length && <p className="empty">Everything is categorized.</p>}

      {!!groups.length && (
        <>
          <table className="tx-table">
            <thead>
              <tr>
                <SortTh label="Merchant" active={sort.key === 'merchant'} dir={sort.dir} onSort={sortBy('merchant', 'asc')} />
                <SortTh label="Visits" num active={sort.key === 'visits'} dir={sort.dir} onSort={sortBy('visits', 'desc')} />
                <SortTh label="Total" num active={sort.key === 'total'} dir={sort.dir} onSort={sortBy('total', 'desc')} />
                <th />
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.merchant}>
                  <td>{g.merchant}</td>
                  <td className="num">{g.count}</td>
                  <td className="num">{formatMoney(g.total, 'IDR')}</td>
                  <td><button type="button" className="ghost" onClick={() => onShow(g.merchant)}>Show</button></td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="tx-cards">
            {groups.map((g) => (
              <li key={g.merchant} className="tx-card">
                <div className="tx-top">
                  <span className="tx-merchant">{g.merchant}</span>
                  <span className="tx-amount">{formatMoney(g.total, 'IDR')}</span>
                </div>
                <div className="tx-bottom">
                  <span className="tx-meta">{g.count} {g.count === 1 ? 'visit' : 'visits'}</span>
                  <button type="button" className="ghost" onClick={() => onShow(g.merchant)}>Show</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
