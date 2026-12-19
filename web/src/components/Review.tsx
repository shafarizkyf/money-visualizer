import { useMemo, useState } from 'react';
import type { Transaction } from '../../../shared/types.js';
import { formatMoney, nextSort, sortRows, type TableSort } from '../lib.js';
import SortTh from './SortTh.js';

type Group = { merchant: string; count: number; total: number };
type GroupKey = 'merchant' | 'visits' | 'total';

const GETTERS: Record<GroupKey, (g: Group) => string | number> = {
  merchant: (g) => g.merchant.toLowerCase(),
  visits: (g) => g.count,
  total: (g) => g.total,
};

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

  const sortBy = (key: GroupKey, firstDir: 'asc' | 'desc') => () => setSort((s) => nextSort(s, key, firstDir));

  return (
    <section className="panel">
      <h2>Uncategorized merchants</h2>
      <p className="hint">
        Add a keyword from these names to a rule in <code>config/categories.json</code>, then restart the server.
      </p>
      {!groups.length && <p className="empty">Everything is categorized.</p>}
      {!!groups.length && (
        <table>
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
      )}
    </section>
  );
}
