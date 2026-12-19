import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Filters, Transaction } from '../../../shared/types.js';
import { formatMoney, nextSort, sortRows, tooltipStyle, type TableSort } from '../lib.js';
import MerchantDetail from './MerchantDetail.js';
import SortTh from './SortTh.js';
import TimeAnalysis from './TimeAnalysis.js';
import Transactions from './Transactions.js';

type Total = { key: string; total: number; count: number };
type MerchantKey = 'merchant' | 'visits' | 'total';

const MERCHANT_GETTERS: Record<MerchantKey, (m: Total) => string | number> = {
  merchant: (m) => m.key.toLowerCase(),
  visits: (m) => m.count,
  total: (m) => m.total,
};

const COLORS = ['#60a5fa', '#34d399', '#fbbf24', '#f87171', '#a78bfa', '#f472b6', '#22d3ee', '#fb923c', '#a3e635', '#e879f9', '#2dd4bf', '#facc15'];

function sumBy(list: Transaction[], keyFn: (t: Transaction) => string): Total[] {
  const map = new Map<string, Total>();
  for (const t of list) {
    const key = keyFn(t);
    const entry = map.get(key) ?? { key, total: 0, count: 0 };
    entry.total += t.amount;
    entry.count += 1;
    map.set(key, entry);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

function monthLabel(month: string): string {
  const [year, mon] = month.split('-').map(Number);
  return new Date(year, mon - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
}

type OverviewProps = {
  transactions: Transaction[];
  filters: Filters;
  setFilters: (filters: Filters) => void;
};

export default function Overview({ transactions, filters, setFilters }: OverviewProps) {
  const [selectedMerchant, setSelectedMerchant] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [merchantSort, setMerchantSort] = useState<TableSort<MerchantKey>>({ key: 'total', dir: 'desc' });

  const idr = transactions.filter((t) => t.currency === 'IDR');
  const usd = transactions.filter((t) => t.currency === 'USD');
  const idrTotal = idr.reduce((sum, t) => sum + t.amount, 0);
  const usdTotal = usd.reduce((sum, t) => sum + t.amount, 0);

  const amounts = idr.map((t) => t.amount).sort((a, b) => a - b);
  const mid = Math.floor(amounts.length / 2);
  const median = amounts.length === 0 ? null : amounts.length % 2 ? amounts[mid] : (amounts[mid - 1] + amounts[mid]) / 2;

  const monthly = sumBy(idr, (t) => t.date.slice(0, 7))
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((m) => ({ month: m.key, total: m.total }));
  const byCategory = sumBy(idr, (t) => t.category);
  const topMerchants = sumBy(idr, (t) => t.merchant).slice(0, 10);
  const sortedMerchants = sortRows(topMerchants, merchantSort, MERCHANT_GETTERS);
  const sortMerchantsBy = (key: MerchantKey, firstDir: 'asc' | 'desc') => () =>
    setMerchantSort((s) => nextSort(s, key, firstDir));

  const selectedCategory = filters.category !== 'all' ? filters.category : null;
  const monthTransactions = selectedMonth
    ? transactions.filter((t) => t.date.slice(0, 7) === selectedMonth)
    : [];

  function toggleMonth(month: string) {
    setSelectedMonth((current) => (current === month ? null : month));
  }

  function toggleCategory(category: string) {
    setFilters({ ...filters, category: selectedCategory === category ? 'all' : category });
  }

  function clearChartSelection() {
    setSelectedMonth(null);
    setFilters({ ...filters, category: 'all' });
  }

  const statusParts = [
    selectedMonth && `Transactions for ${monthLabel(selectedMonth)}`,
    selectedCategory && `Category: ${selectedCategory}`,
  ].filter(Boolean);

  return (
    <>
      <div className="cards">
        <Card label="Total spent (IDR)" value={formatMoney(idrTotal, 'IDR')} />
        <Card label="Median per transaction (IDR)" value={median === null ? '-' : formatMoney(median, 'IDR')} />
        <Card label="Average per transaction (IDR)" value={idr.length ? formatMoney(idrTotal / idr.length, 'IDR') : '-'} />
        <Card label="Total spent (USD)" value={usd.length ? formatMoney(usdTotal, 'USD') : '-'} />
      </div>

      <div className="chart-bar">
        {statusParts.length > 0 ? (
          <>
            <span>{statusParts.join(' · ')}</span>
            <button type="button" className="ghost" onClick={clearChartSelection}>Clear</button>
          </>
        ) : (
          <span className="hint">Click a month bar to see its transactions. Click a category slice to filter by it.</span>
        )}
      </div>

      <div className="charts">
        <section className="panel">
          <h2>Spending per month (IDR)</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis tickFormatter={(v: number) => (v / 1e6).toFixed(1) + 'M'} />
              <Tooltip formatter={(v) => formatMoney(Number(v), 'IDR')} contentStyle={tooltipStyle} itemStyle={{ color: 'var(--text)' }} />
              <Bar
                dataKey="total"
                name="Spent"
                radius={[4, 4, 0, 0]}
                onClick={(d: { payload?: { month?: string } }) => {
                  if (d.payload?.month) toggleMonth(d.payload.month);
                }}
              >
                {monthly.map((m) => (
                  <Cell key={m.month} opacity={selectedMonth && selectedMonth !== m.month ? 0.35 : 1} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="panel">
          <h2>By category (IDR)</h2>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={byCategory}
                dataKey="total"
                nameKey="key"
                outerRadius={100}
                onClick={(d: { payload?: { key?: string } }) => {
                  if (d.payload?.key) toggleCategory(d.payload.key);
                }}
              >
                {byCategory.map((entry, i) => (
                  <Cell
                    key={entry.key}
                    fill={COLORS[i % COLORS.length]}
                    opacity={selectedCategory && selectedCategory !== entry.key ? 0.3 : 1}
                  />
                ))}
              </Pie>
              <Tooltip formatter={(v) => formatMoney(Number(v), 'IDR')} contentStyle={tooltipStyle} itemStyle={{ color: 'var(--text)' }} />
            </PieChart>
          </ResponsiveContainer>
        </section>
      </div>

      {selectedMonth && (
        <>
          <h2 className="section-title">Transactions in {monthLabel(selectedMonth)}</h2>
          <Transactions transactions={monthTransactions} />
        </>
      )}

      <TimeAnalysis transactions={idr} />

      <section className="panel">
        <h2>Top merchants (IDR)</h2>
        <table>
          <thead>
            <tr>
              <SortTh label="Merchant" active={merchantSort.key === 'merchant'} dir={merchantSort.dir} onSort={sortMerchantsBy('merchant', 'asc')} />
              <SortTh label="Visits" num active={merchantSort.key === 'visits'} dir={merchantSort.dir} onSort={sortMerchantsBy('visits', 'desc')} />
              <SortTh label="Total" num active={merchantSort.key === 'total'} dir={merchantSort.dir} onSort={sortMerchantsBy('total', 'desc')} />
            </tr>
          </thead>
          <tbody>
            {sortedMerchants.map((m) => (
              <tr key={m.key}>
                <td>{m.key}</td>
                <td className="num">
                  <button type="button" className="link" onClick={() => setSelectedMerchant(m.key)}>
                    {m.count}
                  </button>
                </td>
                <td className="num">{formatMoney(m.total, 'IDR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {selectedMerchant && (
        <MerchantDetail
          merchant={selectedMerchant}
          transactions={transactions}
          onClose={() => setSelectedMerchant(null)}
        />
      )}
    </>
  );
}

type CardProps = {
  label: string;
  value: string | number;
};

function Card({ label, value }: CardProps) {
  return (
    <div className="card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
