import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Transaction } from '../../../shared/types.js';
import { compareGroups, cumulative, idrIn, isValidRange, PRESETS, presetRanges, spanDays, totalOf, type CompareRow, type PresetKey, type Range } from '../comparison.js';
import { formatCompact, formatMoney, nextSort, sortRows, tooltipStyle, type TableSort } from '../lib.js';
import { BAR_COLOR, useResolvedTheme } from '../theme.js';
import SortTh from './SortTh.js';

type CategoryKey = 'key' | 'a' | 'b' | 'delta' | 'pct';

const CATEGORY_GETTERS: Record<CategoryKey, (r: CompareRow) => string | number> = {
  key: (r) => r.key.toLowerCase(),
  a: (r) => r.a,
  b: (r) => r.b,
  delta: (r) => r.delta,
  pct: (r) => r.pct ?? 0,
};

const B_COLOR = '#f59e0b';

const signed = (v: number): string => `${v > 0 ? '+' : v < 0 ? '−' : ''}${formatMoney(Math.abs(v), 'IDR')}`;
const pctText = (pct: number | null): string => (pct === null ? 'new' : `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`);
const deltaClass = (v: number): string => (v > 0 ? 'delta-up' : v < 0 ? 'delta-down' : '');

type CompareProps = {
  transactions: Transaction[];
};

export default function Compare({ transactions }: CompareProps) {
  const theme = useResolvedTheme();
  const presets = useMemo(() => presetRanges(new Date()), []);
  const [preset, setPreset] = useState<PresetKey>('ytd');
  const [custom, setCustom] = useState<{ a: Range; b: Range }>({ a: presets.ytd.a, b: presets.ytd.b });
  const [catSort, setCatSort] = useState<TableSort<CategoryKey>>({ key: 'delta', dir: 'desc' });

  const fixed = preset === 'custom' ? null : presets[preset];
  const ranges = fixed ? { a: fixed.a, b: fixed.b } : custom;
  const labels = fixed ? { a: fixed.aLabel, b: fixed.bLabel } : { a: 'Period A', b: 'Period B' };
  const ready = isValidRange(ranges.a) && isValidRange(ranges.b);

  const listA = ready ? idrIn(transactions, ranges.a) : [];
  const listB = ready ? idrIn(transactions, ranges.b) : [];
  const totalA = totalOf(listA);
  const totalB = totalOf(listB);
  const delta = totalA - totalB;
  const pct = totalB === 0 ? null : (delta / totalB) * 100;
  const spanA = ready ? spanDays(ranges.a) : 0;
  const spanB = ready ? spanDays(ranges.b) : 0;

  const categoryRows = useMemo(() => compareGroups(listA, listB, (t) => t.category), [listA, listB]);
  const merchantRows = useMemo(() => compareGroups(listA, listB, (t) => t.merchant), [listA, listB]);
  const sortedCategories = sortRows(categoryRows, catSort, CATEGORY_GETTERS);
  const topMovers = [...merchantRows].sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta)).slice(0, 10);

  const up = categoryRows.reduce<CompareRow | null>((best, r) => (r.delta > 0 && (!best || r.delta > best.delta) ? r : best), null);
  const down = categoryRows.reduce<CompareRow | null>((best, r) => (r.delta < 0 && (!best || r.delta < best.delta) ? r : best), null);

  const cumA = ready ? cumulative(listA, ranges.a) : [];
  const cumB = ready ? cumulative(listB, ranges.b) : [];
  const days = Math.max(cumA.length, cumB.length);
  const chartData = Array.from({ length: days }, (_, i) => ({
    day: i + 1,
    a: i < cumA.length ? cumA[i] : null,
    b: i < cumB.length ? cumB[i] : null,
  }));

  const sortCategoriesBy = (key: CategoryKey, firstDir: 'asc' | 'desc') => () =>
    setCatSort((s) => nextSort(s, key, firstDir));

  return (
    <>
      <section className="panel">
        <h2>Compare periods</h2>
        <div className="filter-grid">
          <label className="field">
            <span>Comparison</span>
            <select value={preset} onChange={(e) => setPreset(e.target.value as PresetKey)}>
              {PRESETS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </label>
          {!fixed && (
            <>
              <label className="field">
                <span>Period A from</span>
                <input type="date" value={custom.a.from} onChange={(e) => setCustom({ ...custom, a: { ...custom.a, from: e.target.value } })} />
              </label>
              <label className="field">
                <span>Period A to</span>
                <input type="date" value={custom.a.to} onChange={(e) => setCustom({ ...custom, a: { ...custom.a, to: e.target.value } })} />
              </label>
              <label className="field">
                <span>Period B from</span>
                <input type="date" value={custom.b.from} onChange={(e) => setCustom({ ...custom, b: { ...custom.b, from: e.target.value } })} />
              </label>
              <label className="field">
                <span>Period B to</span>
                <input type="date" value={custom.b.to} onChange={(e) => setCustom({ ...custom, b: { ...custom.b, to: e.target.value } })} />
              </label>
            </>
          )}
        </div>
        <p className="hint">
          A: {labels.a} ({ranges.a.from || '—'} → {ranges.a.to || '—'}) · B: {labels.b} ({ranges.b.from || '—'} → {ranges.b.to || '—'})
        </p>
        {!ready && <p className="error">Pick valid dates for both periods.</p>}
      </section>

      {ready && (
        <>
          <div className="cards">
            <Card label={labels.a} value={formatMoney(totalA, 'IDR')} sub={`${listA.length} transactions`} />
            <Card label={labels.b} value={formatMoney(totalB, 'IDR')} sub={`${listB.length} transactions`} />
            <Card label="Change (A − B)" value={signed(delta)} sub={pctText(pct)} className={deltaClass(delta)} />
            <Card
              label="Average per day"
              value={`${formatMoney(spanA ? totalA / spanA : 0, 'IDR')}`}
              sub={`B: ${formatMoney(spanB ? totalB / spanB : 0, 'IDR')} per day`}
            />
          </div>

          <p className="chart-bar">
            <span>
              Biggest increase: {up ? `${up.key} (${signed(up.delta)})` : '—'} · Biggest decrease: {down ? `${down.key} (${signed(down.delta)})` : '—'}
            </span>
          </p>

          <section className="panel">
            <h2>Running total by day</h2>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" tickFormatter={(d: number) => `Day ${d}`} minTickGap={32} />
                <YAxis tickFormatter={(v: number) => formatCompact(v)} />
                <Tooltip
                  labelFormatter={(d) => `Day ${d}`}
                  formatter={(v, name) => [formatMoney(Number(v), 'IDR'), String(name)]}
                  contentStyle={tooltipStyle}
                  itemStyle={{ color: 'var(--text)' }}
                />
                <Line dataKey="a" name={labels.a} stroke={BAR_COLOR[theme]} strokeWidth={2} dot={false} connectNulls={false} />
                <Line dataKey="b" name={labels.b} stroke={B_COLOR} strokeWidth={2} dot={false} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
            <p className="hint">Shows who spent faster: the higher line has spent more by that day of the period.</p>
          </section>

          <section className="panel">
            <h2>By category (IDR)</h2>
            <table className="tx-table">
              <thead>
                <tr>
                  <SortTh label="Category" active={catSort.key === 'key'} dir={catSort.dir} onSort={sortCategoriesBy('key', 'asc')} />
                  <SortTh label="A" num active={catSort.key === 'a'} dir={catSort.dir} onSort={sortCategoriesBy('a', 'desc')} />
                  <SortTh label="B" num active={catSort.key === 'b'} dir={catSort.dir} onSort={sortCategoriesBy('b', 'desc')} />
                  <SortTh label="Change" num active={catSort.key === 'delta'} dir={catSort.dir} onSort={sortCategoriesBy('delta', 'desc')} />
                  <SortTh label="%" num active={catSort.key === 'pct'} dir={catSort.dir} onSort={sortCategoriesBy('pct', 'desc')} />
                </tr>
              </thead>
              <tbody>
                {sortedCategories.map((r) => (
                  <tr key={r.key}>
                    <td>{r.key}</td>
                    <td className="num">{formatMoney(r.a, 'IDR')}</td>
                    <td className="num">{formatMoney(r.b, 'IDR')}</td>
                    <td className={`num ${deltaClass(r.delta)}`}>{signed(r.delta)}</td>
                    <td className={`num ${deltaClass(r.delta)}`}>{pctText(r.pct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="tx-cards">
              {sortedCategories.map((r) => (
                <li key={r.key} className="tx-card">
                  <div className="tx-top">
                    <span className="tx-merchant">{r.key}</span>
                    <span className={`tx-amount ${deltaClass(r.delta)}`}>{signed(r.delta)}</span>
                  </div>
                  <div className="tx-meta">
                    A {formatMoney(r.a, 'IDR')} · B {formatMoney(r.b, 'IDR')} · {pctText(r.pct)}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <h2>Biggest merchant changes (IDR)</h2>
            <table className="tx-table">
              <thead>
                <tr><th>Merchant</th><th className="num">A</th><th className="num">B</th><th className="num">Change</th></tr>
              </thead>
              <tbody>
                {topMovers.map((r) => (
                  <tr key={r.key}>
                    <td>{r.key}</td>
                    <td className="num">{formatMoney(r.a, 'IDR')}</td>
                    <td className="num">{formatMoney(r.b, 'IDR')}</td>
                    <td className={`num ${deltaClass(r.delta)}`}>{signed(r.delta)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="tx-cards">
              {topMovers.map((r) => (
                <li key={r.key} className="tx-card">
                  <div className="tx-top">
                    <span className="tx-merchant">{r.key}</span>
                    <span className={`tx-amount ${deltaClass(r.delta)}`}>{signed(r.delta)}</span>
                  </div>
                  <div className="tx-meta">A {formatMoney(r.a, 'IDR')} · B {formatMoney(r.b, 'IDR')}</div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}

type CardProps = {
  label: string;
  value: string;
  sub?: string;
  className?: string;
};

function Card({ label, value, sub, className = '' }: CardProps) {
  return (
    <div className="card">
      <span>{label}</span>
      <strong className={className}>{value}</strong>
      {sub && <small>{sub}</small>}
    </div>
  );
}
