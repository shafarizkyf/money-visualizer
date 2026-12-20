import type { Transaction } from '../../shared/types.js';

export type Range = { from: string; to: string };
export type PresetKey = 'ytd' | 'mtd_lm' | 'mtd_ly' | 'custom';

export type CompareRow = { key: string; a: number; b: number; delta: number; pct: number | null };

const DAY_MS = 86400000;
const pad = (n: number): string => String(n).padStart(2, '0');

export const dayKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const toMs = (key: string): number => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

export const spanDays = (r: Range): number => Math.round((toMs(r.to) - toMs(r.from)) / DAY_MS) + 1;

export const isValidRange = (r: Range): boolean => !!r.from && !!r.to && r.from <= r.to;

function sameDayIn(year: number, month: number, day: number): Date {
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, last));
}

export const PRESETS: { value: PresetKey; label: string }[] = [
  { value: 'ytd', label: 'Year to date vs last year' },
  { value: 'mtd_lm', label: 'Month to date vs last month' },
  { value: 'mtd_ly', label: 'Month to date vs last year' },
  { value: 'custom', label: 'Custom dates' },
];

type FixedPreset = { a: Range; b: Range; aLabel: string; bLabel: string };

export function presetRanges(today: Date): Record<Exclude<PresetKey, 'custom'>, FixedPreset> {
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();
  const todayKey = dayKey(today);
  const pm = m === 0 ? 11 : m - 1;
  const py = m === 0 ? y - 1 : y;
  const monthStart = dayKey(new Date(y, m, 1));

  return {
    ytd: {
      a: { from: dayKey(new Date(y, 0, 1)), to: todayKey },
      b: { from: dayKey(new Date(y - 1, 0, 1)), to: dayKey(sameDayIn(y - 1, m, d)) },
      aLabel: `${y} year to date`,
      bLabel: `${y - 1} same period`,
    },
    mtd_lm: {
      a: { from: monthStart, to: todayKey },
      b: { from: dayKey(new Date(py, pm, 1)), to: dayKey(sameDayIn(py, pm, d)) },
      aLabel: 'This month to date',
      bLabel: 'Last month, same days',
    },
    mtd_ly: {
      a: { from: monthStart, to: todayKey },
      b: { from: dayKey(new Date(y - 1, m, 1)), to: dayKey(sameDayIn(y - 1, m, d)) },
      aLabel: 'This month to date',
      bLabel: 'Last year, same days',
    },
  };
}

export function idrIn(transactions: Transaction[], r: Range): Transaction[] {
  return transactions.filter((t) => t.currency === 'IDR' && t.date.slice(0, 10) >= r.from && t.date.slice(0, 10) <= r.to);
}

export function totalOf(list: Transaction[]): number {
  return list.reduce((sum, t) => sum + t.amount, 0);
}

export function compareGroups(listA: Transaction[], listB: Transaction[], keyOf: (t: Transaction) => string): CompareRow[] {
  const groupA = new Map<string, number>();
  const groupB = new Map<string, number>();
  for (const t of listA) groupA.set(keyOf(t), (groupA.get(keyOf(t)) ?? 0) + t.amount);
  for (const t of listB) groupB.set(keyOf(t), (groupB.get(keyOf(t)) ?? 0) + t.amount);

  const keys = new Set([...groupA.keys(), ...groupB.keys()]);
  return [...keys].map((key) => {
    const a = groupA.get(key) ?? 0;
    const b = groupB.get(key) ?? 0;
    return { key, a, b, delta: a - b, pct: b === 0 ? null : ((a - b) / b) * 100 };
  });
}

// Running total by day since the start of the period
export function cumulative(list: Transaction[], r: Range): number[] {
  const span = spanDays(r);
  const daily = new Array<number>(span).fill(0);
  const start = toMs(r.from);
  for (const t of list) {
    const index = Math.round((toMs(t.date.slice(0, 10)) - start) / DAY_MS);
    if (index >= 0 && index < span) daily[index] += t.amount;
  }
  let running = 0;
  return daily.map((value) => (running += value));
}
