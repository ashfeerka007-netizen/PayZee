import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  CreditCard,
  DatabaseBackup,
  FolderTree,
  Landmark,
  LayoutDashboard,
  Menu,
  Moon,
  PieChart,
  Plus,
  Settings as SettingsIcon,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { NavigationTab, TransactionType } from '../types/finance';
import { evaluateRecurringSchedules } from '../utils/calculations';
import { formatMonthLabel, getCurrentMonthKey } from '../utils/dates';

interface NavItem {
  id: NavigationTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'income', label: 'Income', icon: ArrowDownCircle },
  { id: 'expenses', label: 'Expenses', icon: ArrowUpCircle },
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'budget', label: 'Monthly Budget', icon: PieChart },
  { id: 'recurring', label: 'Recurring Expenses', icon: CalendarClock },
  { id: 'bank-accounts', label: 'Bank Accounts', icon: Building2 },
  { id: 'loans', label: 'Loans', icon: Landmark },
  { id: 'credit-cards', label: 'Credit Cards', icon: CreditCard },
  { id: 'investments', label: 'Investments', icon: TrendingUp },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'payment-methods', label: 'Payment Methods', icon: CreditCard },
  { id: 'backup', label: 'Backup & Restore', icon: DatabaseBackup },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

interface LayoutProps {
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  onQuickAdd: (type: TransactionType) => void;
  children: React.ReactNode;
}

export function Layout({ activeTab, onSelectTab, onQuickAdd, children }: LayoutProps) {
  const { data, updateSettings, clearAllData } = useFinance();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const dueAlerts = evaluateRecurringSchedules(data.recurringExpenses).filter(
    (a) => a.isWithinReminderWindow
  );

  const currentMonthLabel = formatMonthLabel(getCurrentMonthKey());

  const handleSelect = (tab: NavigationTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-900 text-slate-100 lg:flex dark:border-slate-800">
        <div className="flex h-16 items-center gap-3 border-b border-slate-800 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 font-bold text-slate-950">
            ₹
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{data.settings.appName}</p>
            <p className="text-xs text-slate-400">Personal Finance</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{item.label}</span>
                {item.id === 'recurring' && dueAlerts.length > 0 && (
                  <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                    {dueAlerts.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 text-xs text-slate-400">
          <p>Local-first storage</p>
          <p className="mt-0.5 text-slate-500">Data stays in your browser</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-slate-900 text-slate-100 shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 font-bold text-slate-950">
                  ₹
                </div>
                <span className="font-semibold text-white">{data.settings.appName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium ${
                      active
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.id === 'recurring' && dueAlerts.length > 0 && (
                      <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                        {dueAlerts.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur md:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-slate-900 md:text-lg dark:text-white">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">{currentMonthLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {data.isDemoMode && (
              <div className="hidden items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 sm:flex dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                <span>Demo Mode</span>
                <button
                  type="button"
                  onClick={clearAllData}
                  className="underline hover:no-underline"
                >
                  Clear
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onQuickAdd('income')}
              className="hidden items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 sm:inline-flex dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
            >
              <Plus className="h-3.5 w-3.5" />
              Income
            </button>

            <button
              type="button"
              onClick={() => onQuickAdd('expense')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Expense</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelect('recurring')}
              className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Recurring reminders"
            >
              <Bell className="h-5 w-5" />
              {dueAlerts.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                updateSettings({
                  theme: data.settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {data.settings.theme === 'dark' ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 pb-24 md:p-6 lg:pb-8">{children}</main>

        {/* Mobile Bottom Navigation */}
        <nav className="no-print fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 py-1.5 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
          {[
            { id: 'dashboard' as const, label: 'Home', icon: LayoutDashboard },
            { id: 'expenses' as const, label: 'Expenses', icon: ArrowUpCircle },
            { id: 'budget' as const, label: 'Budget', icon: PieChart },
            { id: 'reports' as const, label: 'Reports', icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[11px] font-medium ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400"
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
