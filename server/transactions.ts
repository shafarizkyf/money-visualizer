import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import type { Transaction, TransactionsResponse } from '../shared/types.js';

type CategoryRule = { category: string; match: string[] };
type CategoriesConfig = { fallback?: string; rules: CategoryRule[] };
type Categories = { rules: CategoryRule[]; fallback: string };

type TransactionRow = {
  id: string;
  reference_id: string;
  transaction_at: string;
  amount: string;
  currency: string;
  recipient: string;
  source_of_funds: string | null;
  transaction_type: string;
};

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const categoriesFile = path.join(root, 'config', 'categories.json');

const table = process.env.TABLE_NAME;
if (!table || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(table)) {
  throw new Error('TABLE_NAME in .env must be a simple table name');
}

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  max: 5,
  connectionTimeoutMillis: 10000,
});

// Amounts are stored in minor units (e.g. USD 1000 = $10.00, IDR 24000 = Rp 24,000)
const MINOR_UNITS: Record<string, number> = { IDR: 1, USD: 100 };

async function loadCategories(): Promise<Categories> {
  const config = JSON.parse(await fs.readFile(categoriesFile, 'utf8')) as CategoriesConfig;
  const rules = config.rules.map((rule) => ({
    category: rule.category,
    match: rule.match.map((keyword) => keyword.toUpperCase()),
  }));
  return { rules, fallback: config.fallback ?? 'Uncategorized' };
}

function categorize(recipient: string, { rules, fallback }: Categories): string {
  const text = recipient.toUpperCase();
  for (const rule of rules) {
    if (rule.match.some((keyword) => text.includes(keyword))) return rule.category;
  }
  return fallback;
}

function merchantName(recipient: string): string {
  return recipient.split(',')[0].trim();
}

function accountName(source: string): string {
  const rest = source.includes(',') ? source.slice(source.indexOf(',') + 1) : source;
  return rest.split(/[^\x20-\x7E]|[*\d]/)[0].trim() || source;
}

export async function loadTransactions(): Promise<TransactionsResponse> {
  const categories = await loadCategories();
  const { rows } = await pool.query<TransactionRow>(
    `select id, reference_id, to_char(transaction_at, 'YYYY-MM-DD"T"HH24:MI:SS') as transaction_at,
            amount, currency, recipient, source_of_funds, transaction_type
       from "${table}"
      order by transaction_at desc`
  );

  const transactions = rows.map((row): Transaction => {
    const currency = row.currency.trim();
    const minor = MINOR_UNITS[currency] ?? 1;
    return {
      id: Number(row.id),
      referenceId: row.reference_id,
      date: row.transaction_at,
      amount: Number(row.amount) / minor,
      currency,
      recipient: row.recipient,
      merchant: merchantName(row.recipient),
      account: accountName(row.source_of_funds ?? ''),
      type: row.transaction_type,
      category: categorize(row.recipient, categories),
    };
  });

  const categoryNames = [...new Set([...categories.rules.map((r) => r.category), categories.fallback])];
  const accounts = [...new Set(transactions.map((t) => t.account))].sort();

  return { transactions, categories: categoryNames, accounts, fallback: categories.fallback };
}
