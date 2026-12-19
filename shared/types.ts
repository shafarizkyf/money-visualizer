export type Preset = 'all' | '7d' | '30d' | 'month' | 'year' | 'custom';

export type Transaction = {
  id: number;
  referenceId: string;
  date: string;
  amount: number;
  currency: string;
  recipient: string;
  merchant: string;
  account: string;
  type: string;
  category: string;
};

export type TransactionsResponse = {
  transactions: Transaction[];
  categories: string[];
  accounts: string[];
  fallback: string;
};

export type Filters = {
  preset: Preset;
  from: string;
  to: string;
  account: string;
  category: string;
  search: string;
  minAmount: string;
  maxAmount: string;
};
