# Pharmacy Manager (Django + React)

Desktop-style pharmacy system: Django REST backend, React frontend, SQLite database. Runs fully offline on one PC.

## Run on Windows
1. Install Python 3.10+ (python.org, tick "Add Python to PATH").
2. Double-click `Run.bat`. First run installs packages, creates the database and demo data, then opens the app window.
3. Sign in: `admin` / `admin123` (pharmacist, full access) or `cashier` / `cashier123` (cashier). Change both passwords from the **Users** page inside the app.

The React app is already built (`frontend/dist`), so Node is not needed to run.

## Features
- Arabic interface (RTL) by default, with an English toggle (button in the sidebar, remembered per browser)
- Roles: **Pharmacist** (everything) and **Cashier** (POS, view medicines, add/edit customers, see own sales only; no cost prices, purchases, suppliers, reports, users or backup)
- Users page: add users, set role, reset passwords
- Backup page: download a full database backup, export medicines and sales to CSV (opens in Excel with Arabic); automatic backup at every start (last 14 kept in `backend/backups`)
- Receipt shows cashier, with a print button
- Point of sale: barcode scan or search, cart, discount, cash/card, stock deducted atomically, printable receipt, expired items blocked
- Medicines: full CRUD, categories, generic name, prescription flag, expiry, low-stock level, filters
- Purchases: receive stock from suppliers, updates quantity, cost and expiry
- Suppliers, customers, sales history with receipts
- Dashboard (today, 7-day chart, top sellers, low stock, expiring, expired, stock value) and date-range reports with profit
- Token login, Django admin for users and raw data

## Develop
```
cd backend && pip install -r requirements.txt && python manage.py migrate && python manage.py seed_demo && python manage.py runserver
cd frontend && npm install && npm run dev      # proxies /api to :8000
cd frontend && npm run build                   # output served by Django
```
Backup: use the Backup page, or copy `backend/db.sqlite3`. Restore: close the app, replace `backend/db.sqlite3` with the backup, start again.

## Screenshots

Demo data. Arabic interface (RTL) with an English toggle.

| | |
|---|---|
| ![Login](screenshots/login.png) | ![Dashboard](screenshots/dashboard.png) |
| ![Point of sale](screenshots/pos.png) | ![Receipt](screenshots/receipt.png) |
| ![Medicines](screenshots/medicines.png) | ![Users and roles](screenshots/users.png) |
| ![Backup](screenshots/backup.png) | ![Cashier view](screenshots/cashier-view.png) |
| ![English interface](screenshots/dashboard-english.png) | |

## Notes
- Demo accounts and sample medicines are for trying the app. Change the passwords before real use.
- Not yet tested on a real Windows PC or a real receipt printer. Test with your own data before relying on it in a pharmacy.
