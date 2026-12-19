import type { Transaction } from '../../shared/types.js';

export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export type DayPoint = { date: string; total: number; avg7: number };
export type WeekdayPoint = { day: string; total: number; avgPerDay: number };

export type TimeStats = {
  days: DayPoint[];
  weekdays: WeekdayPoint[];
  heat: number[][];
  heatMax: number;
  insights: {
    rangeDays: number;
    activeDays: number;
    avgPerDay: number;
    busiestDay: DayPoint;
    peakWeekday: WeekdayPoint;
    peakHour: number;
    peakHourTotal: number;
  };
};

const DAY_MS = 86400000;

export const toMs = (key: string): number => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

const toKey = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

// Monday = 0 ... Sunday = 6
export const weekdayIndex = (ms: number): number => (new Date(ms).getUTCDay() + 6) % 7;

export function analyzeTime(transactions: Transaction[]): TimeStats | null {
  if (!transactions.length) return null;

  const dayTotals = new Map<string, number>();
  const heat: number[][] = Array.from({ length: 7 }, () => Array<number>(24).fill(0));

  for (const t of transactions) {
    const day = t.date.slice(0, 10);
    dayTotals.set(day, (dayTotals.get(day) ?? 0) + t.amount);
    const hour = Number(t.date.slice(11, 13));
    heat[weekdayIndex(toMs(day))][hour] += t.amount;
  }

  const keys = [...dayTotals.keys()].sort();
  const start = toMs(keys[0]);
  const end = toMs(keys[keys.length - 1]);

  // Fill every day in the range so gaps count as zero spending
  const days: DayPoint[] = [];
  for (let ms = start; ms <= end; ms += DAY_MS) {
    const date = toKey(ms);
    days.push({ date, total: dayTotals.get(date) ?? 0, avg7: 0 });
  }
  days.forEach((d, i) => {
    const window = days.slice(Math.max(0, i - 6), i + 1);
    d.avg7 = window.reduce((sum, x) => sum + x.total, 0) / window.length;
  });

  const weekdayTotals = DAY_NAMES.map((day) => ({ day, total: 0, occurrences: 0 }));
  for (const d of days) {
    const idx = weekdayIndex(toMs(d.date));
    weekdayTotals[idx].total += d.total;
    weekdayTotals[idx].occurrences += 1;
  }
  const weekdays: WeekdayPoint[] = weekdayTotals.map((w) => ({
    day: w.day,
    total: w.total,
    avgPerDay: w.occurrences ? w.total / w.occurrences : 0,
  }));

  const hourTotals = Array.from({ length: 24 }, (_, h) => heat.reduce((sum, row) => sum + row[h], 0));
  const peakHour = hourTotals.indexOf(Math.max(...hourTotals));
  const heatMax = Math.max(...heat.flat());
  const totalIdr = days.reduce((sum, d) => sum + d.total, 0);

  return {
    days,
    weekdays,
    heat,
    heatMax,
    insights: {
      rangeDays: days.length,
      activeDays: days.filter((d) => d.total > 0).length,
      avgPerDay: totalIdr / days.length,
      busiestDay: days.reduce((best, d) => (d.total > best.total ? d : best), days[0]),
      peakWeekday: weekdays.reduce((best, w) => (w.avgPerDay > best.avgPerDay ? w : best), weekdays[0]),
      peakHour,
      peakHourTotal: hourTotals[peakHour],
    },
  };
}
