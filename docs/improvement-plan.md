# Improvement plan: scaling the data flow

## Current state

- `GET /api/transactions` returns every transaction on each page load (708 rows, about 179 KB).
- Filtering, sorting, pagination, and all charts run in the browser.
- Fine for the current data, but the payload grows linearly with the number of transactions.

## Steps

### Step 1: Compress API responses
- Add gzip compression to the Express server.
- Expected result: about 179 KB drops to roughly 25–30 KB, with no UI changes.

### Step 2: Paginate the transaction list on the server
- `GET /api/transactions?page=&pageSize=&sort=&from=&to=&account=&category=&min=&max=&q=`
- Returns the current page plus a total count.
- Search and sorting move to the server.

### Step 3: Aggregate charts on the server
- `GET /api/summary?…` returns the chart data, calculated in PostgreSQL with `GROUP BY`:
  - Total, median (`percentile_cont`), and average
  - Monthly totals, category totals, top merchants
  - Daily series and weekday × hour counts for the heatmap
- Results were checked against the current app figures (median Rp 42,000, average Rp 70,928 for IDR).

### Step 4: Drill-down endpoints
- Clicking a bar, slice, heatmap cell, or merchant requests only the matching transactions.

## Keeping categories editable

- The server reads `config/categories.json` and builds the keyword rules into the SQL query.
- The JSON file stays the single source of truth. No database changes are needed.

## Trade-offs

- More server code, roughly a few hundred lines. The frontend data flow changes.
- Each filter change becomes a request, so the UI needs loading states and debounced search.
- Results should stay identical. Check each figure against the current numbers before removing the old code.

## Order

1. Step 1 (compression). Low risk, quick.
2. Steps 2–4 together, since they share the same filter logic.
