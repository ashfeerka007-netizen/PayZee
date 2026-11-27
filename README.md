# Expense Tracker — Personal Finance & Monthly Budget Manager

A production-quality, responsive, local-first personal expense tracker and monthly budget manager built with **React**, **Vite**, **TypeScript**, **Tailwind CSS**, **Recharts**, and **Lucide React**. Designed for zero-backend static hosting on **GitHub Pages**.

---

## Features

- **Financial Dashboard**: 6 real-time KPI cards (Total Income, Total Expenses, Remaining Balance, Monthly Budget, Budget Utilization %, Savings Amount), period filters (Today, This Week, This Month, Previous Month, Custom Range), interactive charts, budget warnings, and upcoming payment reminders.
- **Income & Expense Management**: Add, edit, duplicate, and delete transactions with confirmation; search, filter by date/category/payment method, and sort by date or amount.
- **Category & Payment Method Management**: Pre-configured Indian/personal finance categories with subcategories, custom category creation, color & icon selection, active/inactive toggles, and safe category deletion with historical transaction reassignment.
- **Monthly Budget Management**: Overall and per-category monthly budgets, copy previous month's budget, visual progress bars, configurable warning thresholds (70% / 90% / 100%), and budget vs. actual charts.
- **Recurring Expenses & Reminders**: Daily, weekly, monthly, quarterly, half-yearly, yearly, and custom interval schedules; one-click "Mark Paid" that creates an actual expense transaction, prevents duplicate entries, and advances the next due date; in-app alerts and optional Browser Notification API alerts.
- **Reports & Analytics**: Daily, Monthly, Annual, and Custom reports with Recharts visualizations, CSV export, and print-friendly monthly financial statements.
- **Backup & Restore**: Full JSON backup export, validated JSON restore with preview & confirmation, CSV exports (all, monthly, annual), and backup reminders.
- **Settings & Themes**: Light & Dark mode, multi-currency support (INR with `₹1,25,000.00` Indian numbering, USD, AED, EUR, GBP, and custom currencies), configurable date formats, and financial year start month.

---

## Local Development

### Prerequisites
- Node.js 20+ and npm

### Run Locally
```bash
npm install
npm run dev
```

### Run Tests & Production Build
```bash
npm test
npm run build
```
The production build is generated in the `dist/` directory.

---

## Deploying to GitHub Pages

This repository includes a pre-configured GitHub Actions workflow at `.github/workflows/deploy.yml` using the official GitHub Pages artifact workflow.

### Step 1: Create a GitHub Repository & Push Code
```bash
git init
git add .
git commit -m "Initial commit: Expense Tracker"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git push -u origin main
```

### Step 2: Enable GitHub Pages in Repository Settings
1. Open your repository on GitHub.
2. Go to **Settings** → **Pages**.
3. Under **Build and deployment** → **Source**, select **GitHub Actions**.
4. The workflow will automatically run on every push to `main` and publish your site to:
   `https://<your-username>.github.io/<your-repo-name>/`

### Step 3: Updating the Application After Deployment
Whenever you make changes locally:
```bash
git add .
git commit -m "Update Expense Tracker"
git push origin main
```
GitHub Actions will automatically rebuild `dist/` and redeploy your updated site within ~1–2 minutes.

---

## Data Storage, Privacy & Limitations

- **100% Client-Side**: All financial data is stored in your browser's `localStorage`. No data is sent to any external server, and no analytics trackers are included.
- **Device-Specific**: `localStorage` data is specific to the browser and device you are using and does not automatically sync across devices. Use **Backup & Restore → Full JSON Backup** regularly to save or transfer your data.
- **Browser Reminders**: Because GitHub Pages is static hosting without a push-notification backend, browser notifications are checked when you open the app or switch back to the tab—they will not fire when the browser is closed.
