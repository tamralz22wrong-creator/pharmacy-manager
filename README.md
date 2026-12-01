# Pharmacy Manager (Django + React)

Desktop-style pharmacy system: Django REST backend, React frontend, SQLite database. Runs fully offline on one PC.

## Run on Windows

1. Install Python 3.10+ (python.org, tick 'Add Python to PATH').
2. Double-click `Run.bat`. First run installs packages, creates the database and demo data, then opens the app window.
3. Sign in: `admin` / `admin123`. Change it at http://127.0.0.1:8765/admin/ (Users). Add cashier accounts there too.

The React app is already built (`frontend/dist`), so Node is not needed to run.

## Features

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

Backup: copy `backend/db.sqlite3`.

## Screenshots

### Dashboard
![Pharmacy dashboard](screenshots/1-dash-6f4cae7e.png)

### Point of sale
![Point of sale screen](screenshots/2-pos-ee45df1a.png)
