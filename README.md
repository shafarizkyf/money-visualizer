# Money Visualizer

A small web app to track money flow from a PostgreSQL `transactions` table. It shows spending over time, by category, and by merchant, with filters, search, and interactive charts. Categories are assigned from merchant names using rules in a JSON file, without AI.

## Demo
- https://www.instagram.com/reel/DhIANl_hSvw

## Features

- **PIN login** (set in `.env`)
- **Overview**
  - Summary cards: total spent (IDR), transaction count, average, USD total
  - Monthly spending bar chart (click a month to filter by it)
  - Category pie chart (click a slice to filter by it)
  - Top merchants table (sortable; click a visit count to see its transactions)
- **Time patterns**
  - Daily spending with a 7-day average (scroll to zoom, drag the bar to pan, double-click to reset, click a point to see transactions)
  - Average spending per weekday (click a bar to see that weekday's transactions)
  - Weekday × hour heatmap (click a cell to see its transactions)
  - Insight cards: average per day, busiest day, highest weekday, peak hour, active days
- **Transactions**
  - Searchable, sortable, paginated table with weekday names in the date column
  - Filters: period presets, From/To dates, account, category, min/max amount, free-text search
  - CSV export of the filtered list
- **Review categories:** uncategorized merchants, sortable, with a "Show" button to see their transactions
- **Theme:** System (default), Light, or Dark. Your choice is saved in the browser.

## Project structure

```
config/categories.json   Category rules (edit this to change categories)
server/                  Express API and database access (TypeScript)
shared/types.ts          Types shared by server and web
web/                     React + Vite frontend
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

All endpoints except login require the `Authorization: Bearer <token>` header.

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/login` | Body `{ "pin": "..." }`. Returns `{ "token": "..." }`. |
| `GET` | `/api/transactions` | Returns all transactions with categories, plus the category list, account list, and fallback category. |

## Security notes

- The app is protected by a single PIN, and it is meant for use on your own network. Don't expose it to the internet without adding HTTPS and stronger authentication.
- Sessions are kept in memory, so logging in again is required after a server restart.
- Keep `.env` private.
