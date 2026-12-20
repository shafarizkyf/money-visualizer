import { useState, type ChangeEvent, type ReactNode } from 'react';
import type { Filters, Preset } from '../../../shared/types.js';
import { defaultFilters, PRESETS, presetRange } from '../lib.js';

type FilterBarProps = {
  filters: Filters;
  setFilters: (filters: Filters) => void;
  accounts: string[];
  categories: string[];
};

type FieldProps = {
  label: string;
  children: ReactNode;
};

function Field({ label, children }: FieldProps) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

const DESKTOP_QUERY = '(min-width: 720px)';

function countActive(filters: Filters): number {
  return [
    filters.preset !== 'all',
    filters.account !== 'all',
    filters.category !== 'all',
    filters.minAmount !== '',
    filters.maxAmount !== '',
  ].filter(Boolean).length;
}

export default function FilterBar({ filters, setFilters, accounts, categories }: FilterBarProps) {
  const [open, setOpen] = useState(() => window.matchMedia(DESKTOP_QUERY).matches);
  const active = countActive(filters);

  const set =
    <K extends keyof Filters>(key: K) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setFilters({ ...filters, [key]: e.target.value as Filters[K] });

  function choosePreset(e: ChangeEvent<HTMLSelectElement>) {
    const preset = e.target.value as Preset;
    setFilters({ ...filters, preset, ...presetRange(preset) });
  }

  function chooseDate(key: 'from' | 'to') {
    return (e: ChangeEvent<HTMLInputElement>) => setFilters({ ...filters, [key]: e.target.value, preset: 'custom' });
  }

  return (
    <section className="filter-panel">
      <input
        className="search-input"
        type="search"
        placeholder="Search merchant, reference, account, category…"
        value={filters.search}
        onChange={set('search')}
      />

      <div className="filter-head">
        <button
          type="button"
          className="ghost filter-toggle"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          Filters
          {active > 0 && <span className="badge">{active}</span>}
          <span className={open ? 'chev up' : 'chev'}>▾</span>
        </button>
        <button type="button" className="ghost" onClick={() => setFilters(defaultFilters())}>
          Reset
        </button>
      </div>

      {open && (
        <div className="filter-grid">
          <Field label="Period">
            <select value={filters.preset} onChange={choosePreset}>
              {PRESETS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </Field>
          <Field label="From">
            <input type="date" value={filters.from} onChange={chooseDate('from')} />
          </Field>
          <Field label="To">
            <input type="date" value={filters.to} onChange={chooseDate('to')} />
          </Field>
          <Field label="Account">
            <select value={filters.account} onChange={set('account')}>
              <option value="all">All accounts</option>
              {accounts.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </Field>
          <Field label="Category">
            <select value={filters.category} onChange={set('category')}>
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Min amount (IDR)">
            <input type="number" min="0" placeholder="0" value={filters.minAmount} onChange={set('minAmount')} />
          </Field>
          <Field label="Max amount (IDR)">
            <input type="number" min="0" placeholder="No limit" value={filters.maxAmount} onChange={set('maxAmount')} />
          </Field>
        </div>
      )}
    </section>
  );
}
