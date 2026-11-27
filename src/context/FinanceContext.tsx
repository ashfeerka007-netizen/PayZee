import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createDemoAppData } from '../data/demoData';
import { createInitialAppData } from '../data/defaults';
import type {
  AppData,
  ApplicationSettings,
  Budget,
  ExpenseCategory,
  IncomeCategory,
  PaymentMethod,
  RecurringExpense,
  Transaction,
} from '../types/finance';
import { evaluateRecurringSchedules, generateId } from '../utils/calculations';
import { calculateNextDueDate, getTodayISO } from '../utils/dates';
import { localStorageAdapter } from '../utils/storage';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

interface FinanceContextValue {
  data: AppData;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (message: string, type?: ToastMessage['type']) => void;
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateTransaction: (id: string, updates: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  duplicateTransaction: (id: string) => void;
  addIncomeCategory: (cat: Omit<IncomeCategory, 'id'>) => void;
  updateIncomeCategory: (id: string, updates: Partial<IncomeCategory>) => void;
  deleteIncomeCategory: (id: string, reassignToId: string) => void;
  addExpenseCategory: (cat: Omit<ExpenseCategory, 'id'>) => void;
  updateExpenseCategory: (id: string, updates: Partial<ExpenseCategory>) => void;
  deleteExpenseCategory: (id: string, reassignToId: string) => void;
  upsertBudget: (monthKey: string, overallLimitMinor: number, categoryLimitsMinor: Record<string, number>) => void;
  copyPreviousMonthBudget: (targetMonthKey: string, sourceMonthKey: string) => boolean;
  addRecurringExpense: (item: Omit<RecurringExpense, 'id' | 'paidDueDates' | 'createdAt' | 'updatedAt'>) => void;
  updateRecurringExpense: (id: string, updates: Partial<RecurringExpense>) => void;
  markRecurringPaid: (id: string, paidDate?: string) => boolean;
  addPaymentMethod: (pm: Omit<PaymentMethod, 'id'>) => void;
  updatePaymentMethod: (id: string, updates: Partial<PaymentMethod>) => void;
  updateSettings: (updates: Partial<ApplicationSettings>) => void;
  restoreData: (newData: AppData) => void;
  loadDemoData: () => void;
  clearAllData: () => void;
  markBackupCompleted: () => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [initialLoad] = useState(() => localStorageAdapter.load());
  const [data, setData] = useState<AppData>(initialLoad.data);
  const [toasts, setToasts] = useState<ToastMessage[]>(() =>
    initialLoad.recoveredFromError && initialLoad.errorMessage
      ? [{ id: generateId('toast'), type: 'warning', message: initialLoad.errorMessage }]
      : []
  );

  const notify = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-4), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist to LocalStorage whenever data changes
  useEffect(() => {
    localStorageAdapter.save(data);
  }, [data]);

  // Apply light/dark theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (data.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    document.title = `${data.settings.appName} — Personal Finance & Budget Manager`;
  }, [data.settings.theme, data.settings.appName]);

  // Check recurring reminders on mount and when tab becomes visible
  const checkReminders = useCallback(() => {
    const today = getTodayISO();
    const alerts = evaluateRecurringSchedules(data.recurringExpenses, today).filter(
      (a) => a.isWithinReminderWindow
    );

    if (alerts.length === 0) return;

    const alreadyNotified = new Set(
      data.reminderHistory.map((h) => `${h.recurringId}:${h.dueDate}`)
    );

    const newHistoryEntries: AppData['reminderHistory'] = [];

    for (const alert of alerts) {
      const key = `${alert.recurring.id}:${alert.recurring.dueDate}`;
      if (alreadyNotified.has(key)) continue;

      const dueText =
        alert.daysUntilDue < 0
          ? `Overdue by ${Math.abs(alert.daysUntilDue)} day(s)`
          : alert.daysUntilDue === 0
          ? 'Due today'
          : `Due in ${alert.daysUntilDue} day(s)`;

      if (
        data.settings.notificationsEnabled &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`Payment Reminder: ${alert.recurring.name}`, {
            body: `${dueText} (${alert.recurring.dueDate})`,
          });
        } catch {
          // Ignore browser notification errors in restricted contexts
        }
      }

      newHistoryEntries.push({
        id: generateId('rem'),
        recurringId: alert.recurring.id,
        dueDate: alert.recurring.dueDate,
        notifiedAt: new Date().toISOString(),
        channel:
          data.settings.notificationsEnabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
            ? 'browser'
            : 'in-app',
      });
    }

    if (newHistoryEntries.length > 0) {
      setData((prev) => ({
        ...prev,
        reminderHistory: [...prev.reminderHistory, ...newHistoryEntries].slice(-200),
      }));
    }
  }, [data.recurringExpenses, data.reminderHistory, data.settings.notificationsEnabled]);

  useEffect(() => {
    checkReminders();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkReminders();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [checkReminders]);

  const addTransaction = useCallback(
    (tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const created: Transaction = {
        ...tx,
        id: generateId('tx'),
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({
        ...prev,
        transactions: [created, ...prev.transactions],
      }));
      notify(`${tx.type === 'income' ? 'Income' : 'Expense'} added successfully.`);
    },
    [notify]
  );

  const updateTransaction = useCallback(
    (id: string, updates: Partial<Transaction>) => {
      setData((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t
        ),
      }));
      notify('Transaction updated.');
    },
    [notify]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      notify('Transaction deleted.', 'info');
    },
    [notify]
  );

  const duplicateTransaction = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      setData((prev) => {
        const source = prev.transactions.find((t) => t.id === id);
        if (!source) return prev;
        const copy: Transaction = {
          ...source,
          id: generateId('tx'),
          description: `${source.description} (Copy)`,
          createdAt: now,
          updatedAt: now,
        };
        return { ...prev, transactions: [copy, ...prev.transactions] };
      });
      notify('Transaction duplicated.');
    },
    [notify]
  );

  const addIncomeCategory = useCallback(
    (cat: Omit<IncomeCategory, 'id'>) => {
      setData((prev) => ({
        ...prev,
        incomeCategories: [...prev.incomeCategories, { ...cat, id: generateId('inc') }],
      }));
      notify(`Income head "${cat.name}" created.`);
    },
    [notify]
  );

  const updateIncomeCategory = useCallback(
    (id: string, updates: Partial<IncomeCategory>) => {
      setData((prev) => ({
        ...prev,
        incomeCategories: prev.incomeCategories.map((c) =>
          c.id === id ? { ...c, ...updates } : c
        ),
      }));
      notify('Income head updated.');
    },
    [notify]
  );

  const deleteIncomeCategory = useCallback(
    (id: string, reassignToId: string) => {
      setData((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.type === 'income' && t.categoryId === id ? { ...t, categoryId: reassignToId } : t
        ),
        incomeCategories: prev.incomeCategories.filter((c) => c.id !== id),
      }));
      notify('Income head deleted and historical records reassigned.', 'info');
    },
    [notify]
  );

  const addExpenseCategory = useCallback(
    (cat: Omit<ExpenseCategory, 'id'>) => {
      setData((prev) => ({
        ...prev,
        expenseCategories: [...prev.expenseCategories, { ...cat, id: generateId('exp') }],
      }));
      notify(`Expense category "${cat.name}" created.`);
    },
    [notify]
  );

  const updateExpenseCategory = useCallback(
    (id: string, updates: Partial<ExpenseCategory>) => {
      setData((prev) => ({
        ...prev,
        expenseCategories: prev.expenseCategories.map((c) =>
          c.id === id ? { ...c, ...updates } : c
        ),
      }));
      notify('Expense category updated.');
    },
    [notify]
  );

  const deleteExpenseCategory = useCallback(
    (id: string, reassignToId: string) => {
      setData((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.type === 'expense' && t.categoryId === id
            ? { ...t, categoryId: reassignToId, subcategoryName: undefined }
            : t
        ),
        recurringExpenses: prev.recurringExpenses.map((r) =>
          r.categoryId === id ? { ...r, categoryId: reassignToId, subcategoryName: undefined } : r
        ),
        expenseCategories: prev.expenseCategories.filter((c) => c.id !== id),
      }));
      notify('Category deleted and historical transactions reassigned.', 'info');
    },
    [notify]
  );

  const upsertBudget = useCallback(
    (monthKey: string, overallLimitMinor: number, categoryLimitsMinor: Record<string, number>) => {
      const now = new Date().toISOString();
      setData((prev) => {
        const existing = prev.budgets.find((b) => b.monthKey === monthKey);
        const nextBudget: Budget = existing
          ? { ...existing, overallLimitMinor, categoryLimitsMinor, updatedAt: now }
          : {
              id: generateId('bud'),
              monthKey,
              overallLimitMinor,
              categoryLimitsMinor,
              updatedAt: now,
            };
        const others = prev.budgets.filter((b) => b.monthKey !== monthKey);
        return { ...prev, budgets: [...others, nextBudget] };
      });
      notify(`Budget saved for ${monthKey}.`);
    },
    [notify]
  );

  const copyPreviousMonthBudget = useCallback(
    (targetMonthKey: string, sourceMonthKey: string): boolean => {
      const source = data.budgets.find((b) => b.monthKey === sourceMonthKey);
      if (!source) {
        notify(`No budget found for ${sourceMonthKey}.`, 'warning');
        return false;
      }
      upsertBudget(targetMonthKey, source.overallLimitMinor, { ...source.categoryLimitsMinor });
      return true;
    },
    [data.budgets, notify, upsertBudget]
  );

  const addRecurringExpense = useCallback(
    (item: Omit<RecurringExpense, 'id' | 'paidDueDates' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const created: RecurringExpense = {
        ...item,
        id: generateId('rec'),
        paidDueDates: [],
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({
        ...prev,
        recurringExpenses: [...prev.recurringExpenses, created],
      }));
      notify(`Recurring expense "${item.name}" scheduled.`);
    },
    [notify]
  );

  const updateRecurringExpense = useCallback(
    (id: string, updates: Partial<RecurringExpense>) => {
      setData((prev) => ({
        ...prev,
        recurringExpenses: prev.recurringExpenses.map((r) =>
          r.id === id ? { ...r, ...updates, updatedAt: new Date().toISOString() } : r
        ),
      }));
      notify('Recurring expense updated.');
    },
    [notify]
  );

  const markRecurringPaid = useCallback(
    (id: string, paidDate = getTodayISO()): boolean => {
      const target = data.recurringExpenses.find((r) => r.id === id);
      if (!target) return false;

      // Prevent duplicate transaction generation for the same dueDate
      if (target.paidDueDates.includes(target.dueDate)) {
        notify(`Payment for due date ${target.dueDate} was already recorded.`, 'warning');
        return false;
      }

      const now = new Date().toISOString();
      const tx: Transaction = {
        id: generateId('tx'),
        type: 'expense',
        date: paidDate,
        amountMinor: target.amountMinor,
        categoryId: target.categoryId,
        subcategoryName: target.subcategoryName,
        paymentMethodId: target.paymentMethodId,
        description: target.name,
        notes: target.notes ? `Recurring (${target.dueDate}): ${target.notes}` : `Recurring payment for ${target.dueDate}`,
        recurringId: target.id,
        createdAt: now,
        updatedAt: now,
      };

      const nextDue = calculateNextDueDate(
        target.dueDate,
        target.frequency,
        target.customIntervalDays
      );

      setData((prev) => ({
        ...prev,
        transactions: [tx, ...prev.transactions],
        recurringExpenses: prev.recurringExpenses.map((r) =>
          r.id === id
            ? {
                ...r,
                dueDate: nextDue,
                lastPaidDate: paidDate,
                paidDueDates: [...r.paidDueDates, target.dueDate],
                updatedAt: now,
              }
            : r
        ),
      }));

      notify(`Marked "${target.name}" as paid and created expense transaction. Next due: ${nextDue}`);
      return true;
    },
    [data.recurringExpenses, notify]
  );

  const addPaymentMethod = useCallback(
    (pm: Omit<PaymentMethod, 'id'>) => {
      setData((prev) => ({
        ...prev,
        paymentMethods: [...prev.paymentMethods, { ...pm, id: generateId('pm') }],
      }));
      notify(`Payment method "${pm.name}" added.`);
    },
    [notify]
  );

  const updatePaymentMethod = useCallback(
    (id: string, updates: Partial<PaymentMethod>) => {
      setData((prev) => ({
        ...prev,
        paymentMethods: prev.paymentMethods.map((m) =>
          m.id === id ? { ...m, ...updates } : m
        ),
      }));
      notify('Payment method updated.');
    },
    [notify]
  );

  const updateSettings = useCallback(
    (updates: Partial<ApplicationSettings>) => {
      setData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...updates,
          warningThresholds: {
            ...prev.settings.warningThresholds,
            ...(updates.warningThresholds || {}),
          },
        },
      }));
      notify('Settings saved.');
    },
    [notify]
  );

  const restoreData = useCallback(
    (newData: AppData) => {
      setData({ ...newData, isDemoMode: false });
      notify('Backup restored successfully.');
    },
    [notify]
  );

  const loadDemoData = useCallback(() => {
    setData(createDemoAppData());
    notify('Sample demo data loaded. You can clear it anytime from Settings or Backup.', 'info');
  }, [notify]);

  const clearAllData = useCallback(() => {
    localStorageAdapter.clear();
    setData(createInitialAppData());
    notify('All application data cleared.', 'info');
  }, [notify]);

  const markBackupCompleted = useCallback(() => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        lastBackupAt: new Date().toISOString(),
      },
    }));
  }, []);

  return (
    <FinanceContext.Provider
      value={{
        data,
        toasts,
        dismissToast,
        notify,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        duplicateTransaction,
        addIncomeCategory,
        updateIncomeCategory,
        deleteIncomeCategory,
        addExpenseCategory,
        updateExpenseCategory,
        deleteExpenseCategory,
        upsertBudget,
        copyPreviousMonthBudget,
        addRecurringExpense,
        updateRecurringExpense,
        markRecurringPaid,
        addPaymentMethod,
        updatePaymentMethod,
        updateSettings,
        restoreData,
        loadDemoData,
        clearAllData,
        markBackupCompleted,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used inside FinanceProvider');
  }
  return ctx;
}
