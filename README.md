# Pharmacy Manager 2.0

A complete pharmacy system for one shop: point of sale, batch-level stock, purchases, customers,
reports, users, backup. Django REST backend + React frontend + SQLite. Runs offline on one PC,
Arabic (RTL) by default with an English toggle.

**Live demo (no install):** https://tamralz22wrong-creator.github.io/pharmacy-manager/
The demo runs the real interface on sample data inside the browser, so every screen can be clicked.
Sign in with the pharmacist or cashier role switch on the login screen.

## Run it on Windows (one click)

1. Install Python 3.10 or newer from python.org and tick **Add Python to PATH**.
2. Double-click **`Run.bat`**.

The first run creates a virtual environment, installs the backend packages, creates the database,
loads demo data, then opens the app in a window (or in the browser if no embedded window is
available). Later runs start in a few seconds. The React build ships in `frontend/dist`, so Node is
not needed to run it.

Sign in:

| User | Password | Role |
|---|---|---|
| `admin` | `admin123` | Pharmacist (everything) |
| `cashier` | `cashier123` | Cashier (POS only) |

Change both passwords from **Users** on the first day. The app keeps its database at
`backend/db.sqlite3` and automatic backups at `backend/backups`.

`Run-Demo.bat` starts a copy that always reseeds sample data (useful to show a customer).

## Run with Docker

```
docker compose up --build
```
Then open http://localhost:8000. Data lives in `./data`.

## Roles

Roles are enforced **server-side** on every endpoint (`accounts/permissions.py`), not just hidden in
the UI. The frontend builds its menu from the permission list the server returns, so a cashier never
sees a screen the server would refuse.

| Permission | Pharmacist | Cashier |
|---|---|---|
| Dashboard | yes | yes |
| Sell (POS) | yes | yes |
| See all sales / other cashiers | yes | no, own sales only |
| Void a sale, take a return | yes | no |
| See cost prices and profit | yes | no |
| Add/edit medicines, categories | yes | read only |
| Adjust stock, write off a batch | yes | no |
| Purchases and suppliers | yes | no |
| Customers | yes | yes |
| Reports | yes | no |
| Users, settings | yes | no |
| Backup, restore, audit log | yes | no |
| Open/close own shift | yes | yes |

## What the app does

**Point of sale.** Barcode scan (USB scanner types into the box) or name/generic-name search. The
product grid lists stock on first load, before anything is typed. Cart with quantity, per-line
discount, invoice discount, cash/card, customer attach, prescription number and prescriber when a
medicine is flagged prescription-only. Totals are computed with exact decimal arithmetic. Completing
a sale deducts stock from batches, writes a stock movement per batch, and prints an 80 mm receipt.
Each sale carries a client UUID, so a double click or a retried request cannot create two sales.

**Stock by batch, FEFO.** Every medicine holds batches with quantity, expiry, batch number and cost.
A sale allocates from the earliest-expiring batch first, inside a database transaction with row
locks. Expired batches are never sold. If stock is short the sale is refused with a clear message
instead of going negative. Stock can also change through purchases, manual adjustment (count
correction) and write-off of an expired batch, and each change records who did it and why.

**Medicines.** Search and filter by category, supplier, low stock, expiring soon, expired,
prescription-only. Shows stock, price, cost (pharmacist only), nearest expiry. Full CRUD, with
soft-delete through `is_active` so history stays intact.

**Purchases.** Create a purchase from a supplier with several lines; receiving it creates batches
(so a delivery with two expiries stays two batches) and updates cost and stock in one transaction.

**Sales history.** Filter by date, cashier, status. Open any sale to see its lines, allocations and
receipt. Void a sale (stock returns to the exact batches it came from) and take partial or full
returns against a specific sale.

**Shifts.** A cashier opens a shift with a counted opening float, sells, closes with a counted
amount; the system shows expected cash, card total and the difference. Pharmacists see all shifts.

**Reports.** Sales by day, profit by product (using the cost stored at sale time, not today's price),
top products, slow movers, stock valuation, low stock, expiry buckets, supplier purchases, cashier
performance, audit log. Every report takes a date range and exports to CSV (UTF-8 with BOM, so Excel
opens Arabic correctly).

**Backup and restore.** One click creates a consistent SQLite backup zip (database + manifest with
row counts), keeps the last 30, downloads to the PC. Restore accepts such a zip, writes a safety copy
of the current database first, and refuses a file that is not a valid backup. An automatic backup
runs at every start.

**Printing.** Receipt is an 80 mm thermal layout (CSS `@page size: 80mm auto`), and any sale can be
reprinted. An A4 invoice print is available from the sale detail.

**Interface.** Arabic RTL first with a full English translation, Cairo font bundled locally (works
with no internet), keyboard-friendly POS, dark sidebar, cards and charts, toast feedback, and
skeleton states. The demo ribbon only appears in the demo build.

## Screenshots

Demo data, Arabic interface with the English toggle available.

| | |
|---|---|
| ![Dashboard](screenshots/dashboard.png) | ![Point of sale](screenshots/pos.png) |
| ![Medicines and stock](screenshots/medicines.png) | ![Sales history](screenshots/sales.png) |
| ![Reports](screenshots/reports.png) | ![Backup and restore](screenshots/backup.png) |
| ![Audit log](screenshots/audit.png) | ![Cashier view](screenshots/cashier-sales.png) |

## What is verified, and what is not

Verified on this machine (Linux, Python 3.11, SQLite):

- `python manage.py test tests` - **27 tests pass**, covering login and role enforcement per
  endpoint (cashier refused on reports, users, purchases, cost prices), FEFO allocation order,
  expired batches blocked, stock never negative, void restoring stock, partial returns, shift totals,
  report maths against a known dataset, backup create/inspect/restore round-trip.
- Full workflow end to end: seed 71 medicines and 382 sales, then sell, void, return, purchase,
  adjust, write off, close a shift, and read the reports and dashboard against that data.
- `launcher.py` starts the server, runs migrations, seeds on first run, takes a backup, and serves
  the built frontend at `/` with the API at `/api/`.
- The demo build (`docs/`) runs the same UI on an in-browser mock of the API.

Not proven, and worth testing before selling:

- **Windows.** `Run.bat` and `launcher.py` were written for Windows but this build was only run on
  Linux. The first-run path (venv creation, pip, firewall prompt) has not been exercised on a real
  Windows PC.
- **Printers.** The receipt is styled for 80 mm paper but has not been printed on a real thermal
  printer. Margins and the cut position may need adjusting per model.
- **Docker.** `Dockerfile` and `docker-compose.yml` are included and follow the same code path as the
  launcher, but the image was not built in this environment.
- **Barcode scanners.** Tested with typed input, not with a physical USB scanner (any scanner that
  types and presses Enter works).
- **Scale.** Tested with a few hundred sales. SQLite is fine for a single shop; there is no
  multi-branch or multi-device sync.

## Project layout

```
backend/            Django project
  config/           settings, urls, wsgi
  accounts/         users, roles, permissions, audit log
  catalog/          medicines, batches, suppliers, customers, stock services
  sales/            sales, sale items, allocations, returns, shifts
  reporting/        dashboard and report endpoints
  ops/              backup/restore, CSV exports, seed_demo, SPA view
  tests/            test suite (27 tests)
frontend/           React 18 + Vite source; dist/ is the built app served by Django
docs/               demo build (GitHub Pages), sample data, no backend
launcher.py         one-command local server for Windows/Linux
Run.bat, run.sh     one-click start
Dockerfile          container build
```

## API

Token authentication (`Authorization: Token ...`). All endpoints under `/api/`:

`auth/login`, `auth/logout`, `auth/me`, `auth/change-password`, `users`, `users/{id}/set-password`,
`users/{id}/toggle-active`, `medicines` (+ `lookup`, `adjust-stock`, `write-off-batch`),
`categories`, `suppliers`, `customers`, `purchases`, `sales` (+ `void`, `return`), `shifts`
(+ `current`, `open`, `close`), `stock-movements`, `settings`, `dashboard`, `reports/*`,
`backup`, `backup/run`, `backup/download`, `backup/restore`, `exports/*`, `health`.

## Develop

```
cd backend && pip install -r requirements.txt
python manage.py migrate && python manage.py seed_demo
python manage.py runserver 8000

cd frontend && npm install
npm run dev        # Vite dev server, proxies /api to :8000
npm run build      # writes frontend/dist, served by Django
npm run build:demo # writes docs/ (in-browser demo, no backend)
```

Tests: `cd backend && python manage.py test tests`

Seed data is deterministic (fixed seed), so screenshots and tests are reproducible.
