# Money Visualizer

A small web app to track money flow from a PostgreSQL `transactions` table. It shows spending over time, by category, and by merchant, with filters, search, interactive charts, and period comparisons. Categories are assigned from merchant names using rules in a JSON file, without AI.

## Screenshots

**Overview**

![Overview dashboard](showcase/overview.png)

**Compare**

![Compare periods](showcase/compare.png)

## Features

### Access and display
- **PIN login** (set in `.env`). Sessions are kept in memory.
- **Themes:** System (default), Light, or Dark. Your choice is saved in the browser. Charts follow the theme.
- **Responsive layout:** on phones, tables become stacked cards with a sort dropdown, filters collapse into an accordion, and popups use the full screen.
- **Hide amounts:** a header button masks every money value (cards, tables, tooltips, chart axes), for example when recording a demo. CSV export is not masked.

### Filters
- Shared filter panel with period presets (all time, last 7 or 30 days, this month, this year, custom), From/To dates, account, category, min/max amount, and free-text search.
- The default period is **This year**. Reset returns to this default.
- On phones the panel starts collapsed and shows a count of active filters.

### Overview tab
- **Summary cards:** total spent (IDR), median per transaction, average per transaction, and total spent (USD).
- **Spending per month (IDR):** stacked bars by category, with the total above each bar. Hover for the category breakdown. Click a segment to see that month's transactions for that category. A **Show legend** button toggles the legend.
- **By category (IDR):** pie chart. Click a slice to filter the dashboard by that category. Colors adapt to the theme.
- **Category trend by month:** one line per category across the months. Use the chips to add or remove categories. It starts with the top 5 categories.
- **Time patterns:**
  - Daily spending with a 7-day average. Scroll to zoom, drag the bar below to pan, double-click or **Reset zoom** to return to the full range, and click a point to see that day's transactions. **Hide/Show legend** toggles the legend.
  - Average spending per weekday. Click a bar to see that weekday's transactions.
  - Weekday × hour heatmap. Click a cell to see its transactions.
  - Insight cards: average per day, busiest day, highest-average weekday, peak hour, and active days.
- **Top merchants (IDR):** sortable table of the 10 largest merchants. Click a visit count to see that merchant's transactions.

### Transactions tab
- Searchable, sortable, paginated list (25 per page). The date column includes the weekday name.
- CSV export of the filtered list.

### Compare tab
- Compares two periods, using all transactions (it ignores the Overview filters).
- Presets: year to date vs last year, month to date vs last month, month to date vs last year, and custom dates for both periods.
- Summary cards: the total for each period, the change (amount and %), and average spend per day.
- Running total by day, to see which period is spending faster.
- Category table, side by side, sortable.
- Biggest merchant changes, plus the largest category increase and decrease.

### Review categories tab
- Lists uncategorized merchants, sortable, with a **Show** button to see their transactions.

### Transaction popups
- Clicking a month segment, a weekday bar, a heatmap cell, a daily point, or a merchant visit count opens a popup. The popup table is sortable, and on phones it switches to cards.

## Project structure

```
config/categories.json   Category rules (edit this to change categories)
server/                  Express API and database access (TypeScript)
shared/types.ts          Types shared by server and web
web/                     React + Vite frontend
  src/comparison.ts      Period and comparison calculations
  src/timeStats.ts       Weekday, hour, and daily calculations
docs/improvement-plan.md Planned scaling work (pagination, server-side aggregation)
showcase/                Screenshots used in this README
Dockerfile               Production image
docker-compose.yml       Runs the app in Docker
.env.example             Template for the environment file
```

## Requirements

- Node.js 22 or newer
- Access to the PostgreSQL database that holds the `transactions` table
- Docker Desktop (optional, for the Docker setup)

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your environment file from the template:

   ```bash
   copy .env.example .env      # Windows
   cp .env.example .env        # macOS / Linux
   ```

3. Edit `.env`:

   | Variable | Description | Example |
   |---|---|---|
   | `DB_HOST` | Database host | `192.168.0.219` |
   | `DB_PORT` | Database port | `5566` |
   | `DB_NAME` | Database name | `postgres` |
   | `DB_USER` | Database user | `postgres` |
   | `DB_PASSWORD` | Database password | |
   | `TABLE_NAME` | Table with the transactions | `transactions` |
   | `APP_PIN` | PIN to unlock the app | choose your own |
   | `PORT` | Port the app listens on | `8787` |

   `.env` contains your password and PIN. It is listed in `.gitignore`, so don't commit it.

## Running locally

Production mode (builds the frontend, then starts the server):

```bash
npm run build
npm start
```

Open `http://localhost:8787` and enter your PIN. From another device on your network, use `http://<your-PC-IP>:8787`. You may need to allow port 8787 in Windows Firewall.

Development mode (hot reload):

```bash
npm run dev:server   # API on PORT (default 8787)
npm run dev:web      # frontend on http://localhost:5173, proxied to the API
```

Type check only:

```bash
npm run typecheck
```

## Changing categories

Categories come from `config/categories.json`. Each rule has a category name and a list of keywords:

```json
{
  "category": "Fuel",
  "match": ["SPBU", "PERTAMINI", "PERTASHOP"]
}
```

- Keywords are matched against the full recipient name, case-insensitive.
- Rules are checked from top to bottom, and the **first match wins**. Put specific rules above general ones.
- Transactions that match no rule go to `fallback` (`Uncategorized`).
- To find unmatched merchants, open the **Review categories** tab.
- To add a new category, add a new rule object with a new `category` name. It appears in the filters and charts automatically.

The file is read on every API request, so after editing it, just refresh the page. No restart is needed.

## Docker

Build and start:

```bash
docker compose up -d --build
```

Then open `http://localhost:8787`.

- The image is built from the `Dockerfile`. It does not include `.env`. Compose passes `.env` to the container at runtime.
- `./config` is mounted into the container, so you can edit `categories.json` without rebuilding.
- The container restarts automatically unless you stop it.

Useful commands:

```bash
docker compose logs -f       # follow logs
docker compose down          # stop and remove the container
docker compose up -d --build # rebuild after code changes
```

### Troubleshooting: container can't reach the database

On Windows with Docker Desktop (WSL 2), the container may not be able to reach a LAN address like `192.168.0.219`, even when the host can. The API then returns `Connection terminated due to connection timeout`. Options:

- Enable mirrored networking for WSL 2: add `networkingMode=mirrored` under `[wsl2]` in `%UserProfile%\.wslconfig`, run `wsl --shutdown`, then restart Docker Desktop.
- Run the app directly on the host with `npm start` instead.
- Deploy with Docker on a Linux machine on the same network, where this usually works without changes.

## API

All endpoints except login require the `Authorization: Bearer <token>` header. Responses are gzip-compressed when the browser supports it.

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/login` | Body `{ "pin": "..." }`. Returns `{ "token": "..." }`. |
| `GET` | `/api/transactions` | Returns all transactions with categories, plus the category list, account list, and fallback category. |

The frontend loads all transactions once per login and does filtering, sorting, and aggregation in the browser. Server-side pagination and aggregation are planned in `docs/improvement-plan.md`.

## Security notes

- The app is protected by a single PIN, and it is meant for use on your own network. Don't expose it to the internet without adding HTTPS and stronger authentication.
- Sessions are kept in memory, so logging in again is required after a server restart.
- Keep `.env` private.
- The **Hide amounts** option only masks values on screen. It doesn't protect the data, and the CSV export contains the real amounts.
