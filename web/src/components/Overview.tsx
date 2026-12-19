import { useState } from 'react';
import { Bar, CartesianGrid, Cell, ComposedChart, Legend, LabelList, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Filters, Transaction } from '../../../shared/types.js';
import { formatCompact, formatMoney, nextSort, sortRows, tooltipStyle, type TableSort } from '../lib.js';
import MerchantDetail from './MerchantDetail.js';
import SortTh from './SortTh.js';
import TimeAnalysis from './TimeAnalysis.js';
import TransactionModal from './TransactionModal.js';
import { PIE_PALETTES, useResolvedTheme } from '../theme.js';

type Total = { key: string; total: number; count: number };
type MerchantKey = 'merchant' | 'visits' | 'total';

const MERCHANT_GETTERS: Record<MerchantKey, (m: Total) => string | number> = {
  merchant: (m) => m.key.toLowerCase(),
  visits: (m) => m.count,
  total: (m) => m.total,
};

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
  const theme = useResolvedTheme();
  const palette = PIE_PALETTES[theme];
  const [selectedMerchant, setSelectedMerchant] = useState<string | null>(null);
  const [monthLegend, setMonthLegend] = useState(false);
  const [trendCats, setTrendCats] = useState<string[] | null>(null);
  const [monthModal, setMonthModal] = useState<{ month: string; category: string | null } | null>(null);
  const [merchantSort, setMerchantSort] = useState<TableSort<MerchantKey>>({ key: 'total', dir: 'desc' });

  const idr = transactions.filter((t) => t.currency === 'IDR');
  const usd = transactions.filter((t) => t.currency === 'USD');
  const idrTotal = idr.reduce((sum, t) => sum + t.amount, 0);
  const usdTotal = usd.reduce((sum, t) => sum + t.amount, 0);

  const amounts = idr.map((t) => t.amount).sort((a, b) => a - b);
  const mid = Math.floor(amounts.length / 2);
  const median = amounts.length === 0 ? null : amounts.length % 2 ? amounts[mid] : (amounts[mid - 1] + amounts[mid]) / 2;

  const stacked = (() => {
    const rows = new Map<string, Record<string, number | string>>();
    for (const t of idr) {
      const month = t.date.slice(0, 7);
      const row = rows.get(month) ?? { month };
      row[t.category] = Number(row[t.category] ?? 0) + t.amount;
      row.total = Number(row.total ?? 0) + t.amount;
      rows.set(month, row);
    }
    return [...rows.values()].sort((a, b) => String(a.month).localeCompare(String(b.month)));
  })();
  const seriesCategories = sumBy(idr, (t) => t.category).map((c) => c.key);
  const activeTrend = trendCats ?? seriesCategories.slice(0, 5);
  const trendData = stacked.map((row) => {
    const out: Record<string, number | string> = { month: row.month };
    for (const cat of activeTrend) out[cat] = Number(row[cat] ?? 0);
    return out;
  });
  const colorOf = (cat: string) => palette[seriesCategories.indexOf(cat) % palette.length];

  function toggleTrend(cat: string) {
    setTrendCats(activeTrend.includes(cat) ? activeTrend.filter((c) => c !== cat) : [...activeTrend, cat]);
  }
  const byCategory = sumBy(idr, (t) => t.category);
  const topMerchants = sumBy(idr, (t) => t.merchant).slice(0, 10);
  const sortedMerchants = sortRows(topMerchants, merchantSort, MERCHANT_GETTERS);
  const sortMerchantsBy = (key: MerchantKey, firstDir: 'asc' | 'desc') => () =>
    setMerchantSort((s) => nextSort(s, key, firstDir));

  const selectedCategory = filters.category !== 'all' ? filters.category : null;
  const monthTransactions = monthModal
    ? transactions.filter(
        (t) => t.date.slice(0, 7) === monthModal.month && (!monthModal.category || t.category === monthModal.category)
      )
    : [];

  function openMonth(month: string, category: string | null) {
    setMonthModal({ month, category });
  }

  function toggleCategory(category: string) {
    setFilters({ ...filters, category: selectedCategory === category ? 'all' : category });
  }

  function clearChartSelection() {
    setFilters({ ...filters, category: 'all' });
  }

  const statusParts = [selectedCategory && `Category: ${selectedCategory}`].filter(Boolean);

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
          <span className="hint">Click a bar segment to see that month's transactions for the category. Click a pie slice to filter by it.</span>
        )}
      </div>

      <div className="charts">
        <section className="panel">
          <div className="table-head">
            <h2>Spending per month (IDR)</h2>
            <button type="button" className="ghost" onClick={() => setMonthLegend((v) => !v)}>
              {monthLegend ? 'Hide legend' : 'Show legend'}
            </button>
          </div>
          <ResponsiveContainer width="100%" height={320}>
            <ComposedChart data={stacked}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis tickFormatter={(v: number) => formatCompact(v)} />
              <Tooltip
                shared={false}
                formatter={(v, name) => [formatMoney(Number(v), 'IDR'), String(name)]}
                contentStyle={tooltipStyle}
                itemStyle={{ color: 'var(--text)' }}
              />
              {monthLegend && <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 12 }} />}
              {seriesCategories.map((cat, i) => (
                <Bar
                  key={cat}
                  dataKey={cat}
                  name={cat}
                  stackId="month"
                  fill={palette[i % palette.length]}
                  onClick={(d: { payload?: { month?: string } }) => {
                    if (d.payload?.month) openMonth(d.payload.month, cat);
                  }}
                />
              ))}
              <Line dataKey="total" stroke="none" dot={false} activeDot={false} legendType="none" isAnimationActive={false}>
                <LabelList dataKey="total" position="top" formatter={(v: unknown) => formatCompact(Number(v))} style={{ fill: 'var(--text)', fontSize: 11 }} />
              </Line>
            </ComposedChart>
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
                    fill={palette[i % palette.length]}
                    opacity={selectedCategory && selectedCategory !== entry.key ? 0.3 : 1}
                  />
                ))}
              </Pie>
              <Tooltip formatter={(v) => formatMoney(Number(v), 'IDR')} contentStyle={tooltipStyle} itemStyle={{ color: 'var(--text)' }} />
            </PieChart>
          </ResponsiveContainer>
        </section>
      </div>

      {monthModal && (
        <TransactionModal
          title={monthModal.category ? `${monthLabel(monthModal.month)} · ${monthModal.category}` : monthLabel(monthModal.month)}
          subtitle={monthModal.category ? 'Transactions in this category for the month' : 'All transactions in this month that match the current filters'}
          transactions={monthTransactions}
          onClose={() => setMonthModal(null)}
        />
      )}

      <section className="panel">
        <h2>Category trend by month (IDR)</h2>
        <div className="chips">
          <button type="button" className={`chip${trendCats === null ? ' active' : ''}`} onClick={() => setTrendCats(null)}>
            Top 5
          </button>
          <button type="button" className="chip" onClick={() => setTrendCats(seriesCategories)}>All</button>
          {seriesCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`chip${activeTrend.includes(cat) ? ' active' : ''}`}
              onClick={() => toggleTrend(cat)}
            >
              <span className="chip-dot" style={{ background: colorOf(cat) }} />
              {cat}
            </button>
          ))}
        </div>
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={trendData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis tickFormatter={(v: number) => formatCompact(v)} />
            <Tooltip
              formatter={(v, name) => [formatMoney(Number(v), 'IDR'), String(name)]}
              contentStyle={tooltipStyle}
              itemStyle={{ color: 'var(--text)' }}
            />
            {activeTrend.map((cat) => (
              <Line
                key={cat}
                dataKey={cat}
                name={cat}
                stroke={colorOf(cat)}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
        <p className="hint">Hover a month to compare categories. Tap the chips to add or remove categories.</p>
      </section>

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
