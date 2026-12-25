import { useEffect, useMemo, useRef, useState } from 'react';
import { Area, Bar, BarChart, Brush, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Transaction } from '../../../shared/types.js';
import { formatCompact, formatMoney, tooltipStyle } from '../lib.js';
import { BAR_COLOR, useResolvedTheme } from '../theme.js';
import { analyzeTime, DAY_NAMES, toMs, weekdayIndex, type DayPoint } from '../timeStats.js';
import TransactionModal from './TransactionModal.js';

type TimeAnalysisProps = {
  transactions: Transaction[];
};

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const MIN_ZOOM_DAYS = 7;

const pad = (n: number): string => String(n).padStart(2, '0');

function formatDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

type Range = { start: number; end: number };

function zoomRange(prev: Range, deltaY: number, pos: number, total: number): Range {
  const size = prev.end - prev.start + 1;
  const factor = deltaY < 0 ? 0.8 : 1.25;
  const minSize = Math.min(MIN_ZOOM_DAYS, total);
  const newSize = Math.min(total, Math.max(minSize, Math.round(size * factor)));
  const anchor = prev.start + Math.round(pos * (size - 1));
  const start = Math.max(0, Math.min(anchor - Math.round(pos * (newSize - 1)), total - newSize));
  return { start, end: start + newSize - 1 };
}

type DailyTrendProps = {
  days: DayPoint[];
  transactions: Transaction[];
};

function DailyTrend({ days, transactions }: DailyTrendProps) {
  const total = days.length;
  const [range, setRange] = useState<Range>({ start: 0, end: total - 1 });
  const [day, setDay] = useState<string | null>(null);
  const [showLegend, setShowLegend] = useState(true);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const pos = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      setRange((prev) => zoomRange(prev, e.deltaY, pos, total));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [total]);

  const resetZoom = () => setRange({ start: 0, end: total - 1 });
  const visibleSize = range.end - range.start + 1;

  function onBrushChange(r: { startIndex?: number; endIndex?: number }) {
    if (r.startIndex === undefined || r.endIndex === undefined) return;
    setRange((prev) =>
      prev.start === r.startIndex && prev.end === r.endIndex ? prev : { start: r.startIndex as number, end: r.endIndex as number }
    );
  }

  function onChartClick(state: unknown) {
    const s = state as { activeLabel?: unknown; activePayload?: { payload?: { date?: string } }[] } | null;
    const label = typeof s?.activeLabel === 'string' ? s.activeLabel : undefined;
    const date = label ?? s?.activePayload?.[0]?.payload?.date;
    if (date) setDay(date);
  }

  return (
    <section className="panel">
      <div className="table-head">
        <h2>Daily spending (IDR) with 7-day average</h2>
        <div className="table-actions">
          <button type="button" className="ghost" onClick={() => setShowLegend((v) => !v)}>
            {showLegend ? 'Hide legend' : 'Show legend'}
          </button>
          <button type="button" className="ghost" onClick={resetZoom} disabled={visibleSize === total}>
            Reset zoom
          </button>
        </div>
      </div>
      <p className="hint">
        {days[range.start].date} → {days[range.end].date} ({visibleSize} days) · Scroll to zoom · Drag the bar below to pan · Double-click to reset · Click the graph to see that day's transactions
      </p>
      <div ref={wrapRef} onDoubleClick={resetZoom}>
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={days} onClick={onChartClick}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} minTickGap={24} />
            <YAxis tickFormatter={(v: number) => formatCompact(v)} />
            <Tooltip
              labelFormatter={(d) => formatDay(String(d))}
              formatter={(v) => formatMoney(Number(v), 'IDR')}
              contentStyle={tooltipStyle}
              itemStyle={{ color: 'var(--text)' }}
            />
            <Area dataKey="total" name="Spent" stroke="#58a6ff" fill="#58a6ff" fillOpacity={0.2} />
            <Line dataKey="avg7" name="7-day average" stroke="#fbbf24" dot={false} strokeWidth={2} />
            {showLegend && <Legend verticalAlign="top" height={32} />}
            <Brush
              dataKey="date"
              height={22}
              travellerWidth={8}
              startIndex={range.start}
              endIndex={range.end}
              onChange={onBrushChange}
              tickFormatter={(d: string) => d.slice(5)}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {day && (
        <TransactionModal
          title={formatDay(day)}
          subtitle="Transactions on this day that match the current filters"
          transactions={transactions.filter((t) => t.date.slice(0, 10) === day)}
          onClose={() => setDay(null)}
        />
      )}
    </section>
  );
}

export default function TimeAnalysis({ transactions }: TimeAnalysisProps) {
  const stats = useMemo(() => analyzeTime(transactions), [transactions]);
  const barColor = BAR_COLOR[useResolvedTheme()];
  const [cell, setCell] = useState<{ w: number; h: number } | null>(null);
  const [weekday, setWeekday] = useState<string | null>(null);

  if (!stats) {
    return (
      <section className="panel">
        <h2>Time patterns</h2>
        <p className="empty">No IDR transactions in this range.</p>
      </section>
    );
  }

  const { insights, days, weekdays, heat, heatMax } = stats;

  return (
    <>
      <h2 className="section-title">Time patterns</h2>

      <div className="cards">
        <Card label="Average per day" value={formatMoney(insights.avgPerDay, 'IDR')} />
        <Card label="Busiest day" value={formatMoney(insights.busiestDay.total, 'IDR')} sub={formatDay(insights.busiestDay.date)} />
        <Card
          label="Highest average weekday"
          value={insights.peakWeekday.day}
          sub={formatMoney(insights.peakWeekday.avgPerDay, 'IDR') + ' per day'}
        />
        <Card
          label="Peak spending hour"
          value={`${pad(insights.peakHour)}:00–${pad(insights.peakHour + 1)}:00`}
          sub={formatMoney(insights.peakHourTotal, 'IDR') + ' total'}
        />
        <Card label="Active days" value={`${insights.activeDays} of ${insights.rangeDays}`} sub="days with spending" />
      </div>

      <DailyTrend key={`${days[0].date}-${days.length}`} days={days} transactions={transactions} />

      <div className="charts">
        <section className="panel">
          <h2>Average spending per weekday (IDR)</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={weekdays}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="day" />
              <YAxis tickFormatter={(v: number) => formatCompact(v)} />
              <Tooltip
                formatter={(v) => formatMoney(Number(v), 'IDR')}
                contentStyle={tooltipStyle}
                itemStyle={{ color: 'var(--text)' }}
              />
              <Bar
                dataKey="avgPerDay"
                name="Average per day"
                fill={barColor}
                radius={[4, 4, 0, 0]}
                onClick={(d: { payload?: { day?: string } }) => {
                  if (d.payload?.day) setWeekday(d.payload.day);
                }}
              />
            </BarChart>
          </ResponsiveContainer>
          <p className="hint">Click a bar to see that weekday's transactions.</p>
        </section>

        <section className="panel">
          <h2>When you spend (weekday × hour)</h2>
          <div className="heatmap">
            <div className="heat-row">
              <span />
              {HOURS.map((h) => (
                <span key={h} className="heat-hour">{h % 3 === 0 ? h : ''}</span>
              ))}
            </div>
            {heat.map((row, w) => (
              <div className="heat-row" key={DAY_NAMES[w]}>
                <span className="heat-day">{DAY_NAMES[w]}</span>
                {row.map((value, h) => (
                  <button
                    key={h}
                    type="button"
                    className="heat-cell"
                    title={`${DAY_NAMES[w]} ${pad(h)}:00 · ${formatMoney(value, 'IDR')}`}
                    style={value > 0 ? { background: `rgba(88, 166, 255, ${(0.15 + 0.85 * value / heatMax).toFixed(2)})` } : undefined}
                    onClick={() => value > 0 && setCell({ w, h })}
                  />
                ))}
              </div>
            ))}
          </div>
          <p className="hint">Darker cells mean more money spent in that hour. Click a cell to see its transactions.</p>
        </section>
      </div>

      {cell && (
        <TransactionModal
          title={`${DAY_NAMES[cell.w]} ${pad(cell.h)}:00–${pad(cell.h + 1)}:00`}
          subtitle="All weekdays at this hour that match the current filters"
          transactions={transactions.filter(
            (t) => Number(t.date.slice(11, 13)) === cell.h && weekdayIndex(toMs(t.date.slice(0, 10))) === cell.w
          )}
          onClose={() => setCell(null)}
        />
      )}

      {weekday && (
        <TransactionModal
          title={`${weekday} · all hours`}
          subtitle="All transactions on this weekday that match the current filters"
          transactions={transactions.filter((t) => weekdayIndex(toMs(t.date.slice(0, 10))) === DAY_NAMES.indexOf(weekday))}
          onClose={() => setWeekday(null)}
        />
      )}
    </>
  );
}

type CardProps = {
  label: string;
  value: string;
  sub?: string;
};

function Card({ label, value, sub }: CardProps) {
  return (
    <div className="card">
      <span>{label}</span>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
    </div>
  );
}
