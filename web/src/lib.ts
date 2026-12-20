import type { Filters, Preset, Transaction } from '../../shared/types.js';

export type SortKey = 'date' | 'amount' | 'merchant' | 'category' | 'account';
export type SortDir = 'asc' | 'desc';

const pad = (n: number): string => String(n).padStart(2, '0');

export const toDateKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const PRESETS: { value: Preset; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom' },
];

export const tooltipStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  color: 'var(--text)',
};

export const EMPTY_FILTERS: Filters = {
  preset: 'all',
  from: '',
  to: '',
  account: 'all',
  category: 'all',
  search: '',
  minAmount: '',
  maxAmount: '',
};

export function defaultFilters(): Filters {
  return { ...EMPTY_FILTERS, preset: 'year', ...presetRange('year') };
}

export function presetRange(preset: Preset): { from: string; to: string } {
  const today = new Date();
  const daysAgo = (n: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);
  switch (preset) {
    case '7d':
      return { from: toDateKey(daysAgo(6)), to: toDateKey(today) };
    case '30d':
      return { from: toDateKey(daysAgo(29)), to: toDateKey(today) };
    case 'month':
      return { from: toDateKey(new Date(today.getFullYear(), today.getMonth(), 1)), to: toDateKey(today) };
    case 'year':
      return { from: toDateKey(new Date(today.getFullYear(), 0, 1)), to: toDateKey(today) };
    default:
      return { from: '', to: '' };
  }
}

export function filterTransactions(transactions: Transaction[], filters: Filters): Transaction[] {
  const search = filters.search.trim().toLowerCase();
  const min = filters.minAmount === '' ? null : Number(filters.minAmount);
  const max = filters.maxAmount === '' ? null : Number(filters.maxAmount);

  return transactions.filter((t) => {
    const day = t.date.slice(0, 10);
    if (filters.from && day < filters.from) return false;
    if (filters.to && day > filters.to) return false;
    if (filters.account !== 'all' && t.account !== filters.account) return false;
    if (filters.category !== 'all' && t.category !== filters.category) return false;
    if (min !== null && t.amount < min) return false;
    if (max !== null && t.amount > max) return false;
    if (search) {
      const haystack = `${t.merchant} ${t.recipient} ${t.referenceId} ${t.account} ${t.category}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

const SORT_VALUES: Record<SortKey, (t: Transaction) => string | number> = {
  date: (t) => t.date,
  amount: (t) => t.amount,
  merchant: (t) => t.merchant.toLowerCase(),
  category: (t) => t.category.toLowerCase(),
  account: (t) => t.account.toLowerCase(),
};

export function sortTransactions(transactions: Transaction[], key: SortKey, dir: SortDir): Transaction[] {
  const get = SORT_VALUES[key];
  const sign = dir === 'asc' ? 1 : -1;
  return [...transactions].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    const cmp =
      typeof x === 'number' && typeof y === 'number'
        ? x - y
        : String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0;
    return cmp * sign;
  });
}

export type TableSort<K extends string> = { key: K; dir: SortDir };

export function nextSort<K extends string>(sort: TableSort<K>, key: K, firstDir: SortDir): TableSort<K> {
  if (sort.key !== key) return { key, dir: firstDir };
  return { key, dir: sort.dir === 'asc' ? 'desc' : 'asc' };
}

export function sortRows<T, K extends string>(
  rows: T[],
  sort: TableSort<K>,
  getters: Record<K, (row: T) => string | number>
): T[] {
  const get = getters[sort.key];
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    const cmp =
      typeof x === 'number' && typeof y === 'number'
        ? x - y
        : String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0;
    return cmp * sign;
  });
}

export function formatDateTime(date: string): string {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  const day = new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return `${day} · ${date.slice(11, 16)}`;
}

let amountsHidden = localStorage.getItem('mv_hide_amounts') === '1';

export function getAmountsHidden(): boolean {
  return amountsHidden;
}

export function setAmountsHidden(hidden: boolean): void {
  amountsHidden = hidden;
  localStorage.setItem('mv_hide_amounts', hidden ? '1' : '0');
}

export function formatCompact(v: number): string {
  if (amountsHidden) return '•••';
  return v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : (v / 1e3).toFixed(0) + 'k';
}

export function formatMoney(amount: number, currency: string): string {
  if (amountsHidden) return `${currency === 'USD' ? '$' : 'Rp'} ••••••`;
  return new Intl.NumberFormat(currency === 'USD' ? 'en-US' : 'id-ID', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'USD' ? 2 : 0,
  }).format(amount);
}
