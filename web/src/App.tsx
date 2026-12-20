import { useEffect, useMemo, useRef, useState } from 'react';
import type { Filters, TransactionsResponse } from '../../shared/types.js';
import Login from './components/Login.js';
import FilterBar from './components/FilterBar.js';
import Overview from './components/Overview.js';
import Transactions from './components/Transactions.js';
import Compare from './components/Compare.js';
import Review from './components/Review.js';
import ThemeSelect from './components/ThemeSelect.js';
import { defaultFilters, EMPTY_FILTERS, filterTransactions, getAmountsHidden, setAmountsHidden } from './lib.js';

type Tab = 'overview' | 'transactions' | 'compare' | 'review';

const TABS: { value: Tab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'transactions', label: 'Transactions' },
  { value: 'compare', label: 'Compare' },
  { value: 'review', label: 'Review categories' },
];

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('mv_token'));
  const [data, setData] = useState<TransactionsResponse | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('overview');
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [hideAmounts, setHideAmounts] = useState(getAmountsHidden);

  function toggleAmounts() {
    const next = !hideAmounts;
    setAmountsHidden(next);
    setHideAmounts(next);
  }

  function logout() {
    localStorage.removeItem('mv_token');
    setData(null);
    setToken(null);
  }

  const loadedToken = useRef<string | null>(null);

  useEffect(() => {
    if (!token || loadedToken.current === token) return;
    loadedToken.current = token;
    setError('');
    (async () => {
      try {
        const res = await fetch('/api/transactions', { headers: { Authorization: `Bearer ${token}` } });
        if (res.status === 401) return logout();
        const json = (await res.json()) as TransactionsResponse & { error?: string };
        if (!res.ok) throw new Error(json.error ?? 'Failed to load data');
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load data');
      }
    })();
  }, [token]);

  const filtered = useMemo(
    () => (data ? filterTransactions(data.transactions, filters) : []),
    [data, filters]
  );

  if (!token) {
    return (
      <Login
        onLogin={(t) => {
          localStorage.setItem('mv_token', t);
          setToken(t);
        }}
      />
    );
  }
  if (error) {
    return (
      <div className="page">
        <p className="error">{error}</p>
        <button type="button" onClick={logout}>Log out</button>
      </div>
    );
  }
  if (!data) return <div className="page">Loading…</div>;

  function showMerchant(merchant: string) {
    setFilters({ ...EMPTY_FILTERS, search: merchant });
    setTab('transactions');
  }

  return (
    <div className="page">
      <header>
        <h1>Money Visualizer</h1>
        <div className="header-actions">
          <button type="button" className="ghost" onClick={toggleAmounts} aria-pressed={hideAmounts}>
            {hideAmounts ? 'Show amounts' : 'Hide amounts'}
          </button>
          <ThemeSelect />
          <button type="button" className="ghost" onClick={logout}>Log out</button>
        </div>
      </header>

      <FilterBar filters={filters} setFilters={setFilters} accounts={data.accounts} categories={data.categories} />

      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            className={tab === t.value ? 'active' : ''}
            onClick={() => setTab(t.value)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'overview' && <Overview transactions={filtered} filters={filters} setFilters={setFilters} />}
      {tab === 'transactions' && <Transactions transactions={filtered} />}
      {tab === 'compare' && <Compare transactions={data.transactions} />}
      {tab === 'review' && (
        <Review transactions={data.transactions} fallback={data.fallback} onShow={showMerchant} />
      )}
    </div>
  );
}
