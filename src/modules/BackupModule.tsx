import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Printer,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useFinance } from '../context/FinanceContext';
import { getCurrentMonthKey } from '../utils/dates';
import {
  type BackupValidationResult,
  buildTransactionsCSV,
  downloadTextFile,
  validateBackupJSON,
} from '../utils/storage';

export function BackupModule() {
  const { data, restoreData, clearAllData, markBackupCompleted, notify } = useFinance();

  const [validation, setValidation] = useState<BackupValidationResult | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const daysSinceBackup = data.settings.lastBackupAt
    ? Math.floor(
        (Date.now() - new Date(data.settings.lastBackupAt).getTime()) / (1000 * 60 * 60 * 24)
      )
    : null;

  const backupDue =
    daysSinceBackup === null || daysSinceBackup >= data.settings.backupReminderDays;

  const handleDownloadJSON = () => {
    const filename = `expense-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    downloadTextFile(filename, JSON.stringify(data, null, 2), 'application/json');
    markBackupCompleted();
    notify('Full JSON backup downloaded.');
  };

  const handleExportAllCSV = () => {
    const csv = buildTransactionsCSV(
      data.transactions,
      data.incomeCategories,
      data.expenseCategories,
      data.paymentMethods
    );
    downloadTextFile(
      `transactions-all-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8;'
    );
    notify('All transactions exported to CSV.');
  };

  const handleExportMonthlyCSV = () => {
    const monthKey = getCurrentMonthKey();
    const tx = data.transactions.filter((t) => t.date.startsWith(monthKey));
    const csv = buildTransactionsCSV(
      tx,
      data.incomeCategories,
      data.expenseCategories,
      data.paymentMethods
    );
    downloadTextFile(`monthly-report-${monthKey}.csv`, csv, 'text/csv;charset=utf-8;');
    notify(`Monthly report (${monthKey}) exported to CSV.`);
  };

  const handleExportAnnualCSV = () => {
    const year = new Date().getFullYear().toString();
    const tx = data.transactions.filter((t) => t.date.startsWith(year));
    const csv = buildTransactionsCSV(
      tx,
      data.incomeCategories,
      data.expenseCategories,
      data.paymentMethods
    );
    downloadTextFile(`annual-report-${year}.csv`, csv, 'text/csv;charset=utf-8;');
    notify(`Annual report (${year}) exported to CSV.`);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = validateBackupJSON(text);
    setValidation(result);
    e.target.value = '';
  };

  const handleConfirmRestore = () => {
    if (validation?.valid && validation.data) {
      restoreData(validation.data);
      setValidation(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* LocalStorage Notice & Backup Reminder */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-500" />
          <div className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">
              Browser-Only Storage & Backup Policy
            </p>
            <p>
              Your financial records are stored locally in this browser&apos;s{' '}
              <code>localStorage</code> and are never transmitted to external servers. LocalStorage
              data is browser/device-specific and is not automatically synchronized between devices.
            </p>
            {backupDue && (
              <p className="pt-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                Backup Reminder:{' '}
                {daysSinceBackup === null
                  ? 'You have not downloaded a JSON backup yet.'
                  : `Last backup was ${daysSinceBackup} day(s) ago.`}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Export Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <button
          type="button"
          onClick={handleDownloadJSON}
          className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600"
        >
          <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
            <Download className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold">Full JSON Backup</h3>
            <p className="mt-1 text-xs text-slate-500">
              Download all transactions, budgets, categories, recurring schedules, and settings.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={handleExportAllCSV}
          className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600"
        >
          <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold">Export Transactions (CSV)</h3>
            <p className="mt-1 text-xs text-slate-500">
              Export all {data.transactions.length} transactions for Excel or Google Sheets.
            </p>
          </div>
        </button>

        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-semibold">Report Exports</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportMonthlyCSV}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              Monthly CSV
            </button>
            <button
              type="button"
              onClick={handleExportAnnualCSV}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              Annual CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
          </div>
        </div>
      </div>

      {/* Restore Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-semibold">Restore from JSON Backup</h3>
        <p className="mt-1 text-xs text-slate-500">
          Select a previously exported JSON backup file. Your file will be validated and previewed
          before modifying existing data.
        </p>

        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700">
          <Upload className="h-4 w-4" />
          Choose JSON Backup File
          <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="hidden" />
        </label>

        {validation && (
          <div className="mt-4 rounded-xl border p-4 dark:border-slate-700">
            {validation.valid && validation.summary ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Backup validated successfully — ready to restore
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 sm:grid-cols-3 dark:text-slate-300">
                  <div>Transactions: {validation.summary.transactionsCount}</div>
                  <div>Budgets: {validation.summary.budgetsCount}</div>
                  <div>Recurring: {validation.summary.recurringCount}</div>
                  <div>Expense Categories: {validation.summary.expenseCategoriesCount}</div>
                  <div>Income Heads: {validation.summary.incomeCategoriesCount}</div>
                  <div>Payment Methods: {validation.summary.paymentMethodsCount}</div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleConfirmRestore}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Confirm & Replace Current Data
                  </button>
                  <button
                    type="button"
                    onClick={() => setValidation(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-1 text-sm text-rose-600 dark:text-rose-400">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4" />
                  Backup validation failed
                </div>
                <ul className="list-disc pl-5 text-xs">
                  {validation.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Danger Zone */}
      <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5 dark:border-rose-900/60 dark:bg-rose-950/20">
        <h3 className="text-base font-semibold text-rose-900 dark:text-rose-200">Danger Zone</h3>
        <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
          Permanently erase all transactions, budgets, categories, and settings stored in this
          browser. Download a JSON backup first if you want to keep your records.
        </p>
        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          className="mt-3 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          <Trash2 className="h-4 w-4" />
          Clear All Application Data
        </button>
      </div>

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear All Data?"
        description="This will permanently delete all transactions, budgets, recurring schedules, and custom categories from LocalStorage. This cannot be undone."
        confirmLabel="Yes, Clear Everything"
        danger
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearAllData();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}
