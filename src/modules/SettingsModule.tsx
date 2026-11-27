import React, { useState } from 'react';
import { RotateCcw, Save, Sparkles } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useFinance } from '../context/FinanceContext';
import type { DateFilterPreset, DateFormatOption, NavigationTab, ThemeMode } from '../types/finance';
import { SUPPORTED_CURRENCIES } from '../utils/currency';

export function SettingsModule({ onNavigate }: { onNavigate: (tab: NavigationTab) => void }) {
  const { data, updateSettings, loadDemoData, clearAllData } = useFinance();
  const s = data.settings;
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const [appName, setAppName] = useState(s.appName);
  const [currency, setCurrency] = useState(
    SUPPORTED_CURRENCIES.some((c) => c.code === s.currency) ? s.currency : 'CUSTOM'
  );
  const [customCode, setCustomCode] = useState(
    SUPPORTED_CURRENCIES.some((c) => c.code === s.currency) ? '' : s.currency
  );
  const [customSymbol, setCustomSymbol] = useState(s.customCurrencySymbol || '');
  const [dateFormat, setDateFormat] = useState<DateFormatOption>(s.dateFormat);
  const [fyStart, setFyStart] = useState(String(s.financialYearStartMonth));
  const [theme, setTheme] = useState<ThemeMode>(s.theme);
  const [defaultPeriod, setDefaultPeriod] = useState<DateFilterPreset>(s.defaultDashboardPeriod);
  const [notificationsEnabled, setNotificationsEnabled] = useState(s.notificationsEnabled);
  const [warningPct, setWarningPct] = useState(String(s.warningThresholds.warning));
  const [nearLimitPct, setNearLimitPct] = useState(String(s.warningThresholds.nearLimit));
  const [exceededPct, setExceededPct] = useState(String(s.warningThresholds.exceeded));
  const [backupReminderDays, setBackupReminderDays] = useState(String(s.backupReminderDays));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedCurrency =
      currency === 'CUSTOM' ? (customCode.trim().toUpperCase() || 'INR') : currency;

    updateSettings({
      appName: appName.trim() || 'Expense Tracker',
      currency: resolvedCurrency,
      customCurrencySymbol: currency === 'CUSTOM' ? customSymbol.trim() : '',
      dateFormat,
      financialYearStartMonth: Math.min(12, Math.max(1, parseInt(fyStart, 10) || 4)),
      theme,
      defaultDashboardPeriod: defaultPeriod,
      notificationsEnabled,
      backupReminderDays: Math.max(1, parseInt(backupReminderDays, 10) || 14),
      warningThresholds: {
        warning: Math.max(1, parseInt(warningPct, 10) || 70),
        nearLimit: Math.max(1, parseInt(nearLimitPct, 10) || 90),
        exceeded: Math.max(1, parseInt(exceededPct, 10) || 100),
      },
    });
  };

  return (
    <form onSubmit={handleSave} className="max-w-3xl space-y-6">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-semibold">General Preferences</h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Application Name</label>
            <input
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Theme</label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol.trim()}) — {c.name}
                </option>
              ))}
              <option value="CUSTOM">Other Custom Currency</option>
            </select>
          </div>

          {currency === 'CUSTOM' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Code</label>
                <input
                  type="text"
                  placeholder="e.g. CAD"
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Symbol</label>
                <input
                  type="text"
                  placeholder="e.g. C$"
                  value={customSymbol}
                  onChange={(e) => setCustomSymbol(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Date Format</label>
            <select
              value={dateFormat}
              onChange={(e) => setDateFormat(e.target.value as DateFormatOption)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Financial Year Start Month
            </label>
            <select
              value={fyStart}
              onChange={(e) => setFyStart(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="1">January</option>
              <option value="4">April (India FY)</option>
              <option value="7">July</option>
              <option value="10">October</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Default Dashboard Period
            </label>
            <select
              value={defaultPeriod}
              onChange={(e) => setDefaultPeriod(e.target.value as DateFilterPreset)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="today">Today</option>
              <option value="this-week">This Week</option>
              <option value="this-month">This Month</option>
              <option value="previous-month">Previous Month</option>
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-semibold">Budget Warning Thresholds (%)</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Warning (%)</label>
            <input
              type="number"
              min="1"
              max="100"
              value={warningPct}
              onChange={(e) => setWarningPct(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Near Limit (%)</label>
            <input
              type="number"
              min="1"
              max="100"
              value={nearLimitPct}
              onChange={(e) => setNearLimitPct(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Exceeded (%)</label>
            <input
              type="number"
              min="1"
              max="200"
              value={exceededPct}
              onChange={(e) => setExceededPct(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-semibold">Notifications & Backup</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            Enable browser notifications (when app is open)
          </label>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Backup Reminder Interval (Days)
            </label>
            <input
              type="number"
              min="1"
              value={backupReminderDays}
              onChange={(e) => setBackupReminderDays(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('backup')}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Go to Backup & Restore
          </button>
          <button
            type="button"
            onClick={loadDemoData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Load Sample Demo Data
          </button>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset All Data
          </button>
        </div>
      </div>

      <button
        type="submit"
        className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
      >
        <Save className="h-4 w-4" />
        Save Settings
      </button>

      <ConfirmModal
        open={confirmResetOpen}
        title="Reset All Application Data?"
        description="This will permanently erase all transactions, budgets, bank accounts, loans, credit cards, investments, and custom settings from this browser and restore clean defaults."
        confirmLabel="Yes, Reset Data"
        danger
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          clearAllData();
          setConfirmResetOpen(false);
        }}
      />
    </form>
  );
}
