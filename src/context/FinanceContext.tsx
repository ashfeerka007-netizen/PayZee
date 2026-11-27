import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createDemoAppData } from '../data/demoData';
import { createInitialAppData } from '../data/defaults';
import type {
  AppData,
  ApplicationSettings,
  BankAccount,
  BankTransaction,
  Budget,
  CreditCard,
  CreditCardTransaction,
  ExpenseCategory,
  IncomeCategory,
  Investment,
  InvestmentCashFlow,
  Loan,
  LoanPayment,
  PaymentMethod,
  RecurringExpense,
  SipPlan,
  Transaction,
} from '../types/finance';
import { evaluateRecurringSchedules, generateId } from '../utils/calculations';
import { calculateNextDueDate, getTodayISO } from '../utils/dates';
import {
  advanceLoanDueDate,
  maskAccountNumber,
} from '../utils/financeModules';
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
  // Transactions
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateTransaction: (id: string, updates: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  duplicateTransaction: (id: string) => void;
  // Categories
  addIncomeCategory: (cat: Omit<IncomeCategory, 'id'>) => void;
  updateIncomeCategory: (id: string, updates: Partial<IncomeCategory>) => void;
  deleteIncomeCategory: (id: string, reassignToId: string) => void;
  addExpenseCategory: (cat: Omit<ExpenseCategory, 'id'>) => void;
  updateExpenseCategory: (id: string, updates: Partial<ExpenseCategory>) => void;
  deleteExpenseCategory: (id: string, reassignToId: string) => void;
  // Budgets
  upsertBudget: (
    monthKey: string,
    overallLimitMinor: number,
    categoryLimitsMinor: Record<string, number>
  ) => void;
  copyPreviousMonthBudget: (targetMonthKey: string, sourceMonthKey: string) => boolean;
  // Recurring
  addRecurringExpense: (
    item: Omit<RecurringExpense, 'id' | 'paidDueDates' | 'createdAt' | 'updatedAt'>
  ) => void;
  updateRecurringExpense: (id: string, updates: Partial<RecurringExpense>) => void;
  markRecurringPaid: (id: string, paidDate?: string) => boolean;
  // Payment Methods
  addPaymentMethod: (pm: Omit<PaymentMethod, 'id'>) => void;
  updatePaymentMethod: (id: string, updates: Partial<PaymentMethod>) => void;
  // Bank Accounts
  addBankAccount: (
    acc: Omit<BankAccount, 'id' | 'currentBalanceMinor' | 'createdAt' | 'updatedAt'>
  ) => void;
  updateBankAccount: (id: string, updates: Partial<BankAccount>) => void;
  deleteBankAccount: (id: string) => void;
  recordBankDepositOrWithdrawal: (params: {
    accountId: string;
    type: 'deposit' | 'withdrawal' | 'adjustment';
    date: string;
    amountMinor: number; // positive for deposit/withdrawal, signed for adjustment
    description: string;
    notes?: string;
  }) => void;
  transferBetweenBankAccounts: (params: {
    fromAccountId: string;
    toAccountId: string;
    date: string;
    amountMinor: number;
    description: string;
    notes?: string;
  }) => boolean;
  // Loans
  addLoan: (
    loan: Omit<Loan, 'id' | 'paidDueDates' | 'createdAt' | 'updatedAt'>
  ) => void;
  updateLoan: (id: string, updates: Partial<Loan>) => void;
  deleteLoan: (id: string) => void;
  recordLoanPayment: (params: {
    loanId: string;
    paymentDate: string;
    dueDate?: string;
    totalAmountMinor: number;
    principalComponentMinor: number;
    interestComponentMinor: number;
    paymentType: 'emi' | 'prepayment';
    bankAccountId?: string;
    createExpenseTransaction: boolean;
    notes?: string;
  }) => boolean;
  // Credit Cards
  addCreditCard: (
    card: Omit<CreditCard, 'id' | 'createdAt' | 'updatedAt'>
  ) => void;
  updateCreditCard: (id: string, updates: Partial<CreditCard>) => void;
  deleteCreditCard: (id: string) => void;
  recordCreditCardActivity: (params: {
    cardId: string;
    kind: 'purchase' | 'payment' | 'refund';
    date: string;
    amountMinor: number;
    description: string;
    categoryId?: string;
    bankAccountId?: string;
    recordAsExpense?: boolean;
    notes?: string;
  }) => void;
  // Investments & SIPs
  addInvestment: (
    inv: Omit<Investment, 'id' | 'createdAt' | 'updatedAt'>
  ) => void;
  updateInvestment: (id: string, updates: Partial<Investment>) => void;
  deleteInvestment: (id: string) => void;
  recordInvestmentCashFlow: (params: {
    investmentId: string;
    type: 'contribution' | 'withdrawal' | 'return';
    date: string;
    amountMinor: number;
    bankAccountId?: string;
    notes?: string;
  }) => void;
  addSipPlan: (sip: Omit<SipPlan, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateSipPlan: (id: string, updates: Partial<SipPlan>) => void;
  recordSipInstallment: (sipId: string, date?: string) => void;
  // Settings & Data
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

  useEffect(() => {
    localStorageAdapter.save(data);
  }, [data]);

  useEffect(() => {
    const root = document.documentElement;
    if (data.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    document.title = `${data.settings.appName} — Personal Finance & Budget Manager`;
  }, [data.settings.theme, data.settings.appName]);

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
          // Ignore browser notification errors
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

  // ==========================================
  // TRANSACTIONS (WITH BANK / CARD SYNC)
  // ==========================================

  const addTransaction = useCallback(
    (tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const txId = generateId('tx');
      const created: Transaction = {
        ...tx,
        id: txId,
        createdAt: now,
        updatedAt: now,
      };

      setData((prev) => {
        let nextBankAccounts = prev.bankAccounts;
        let nextBankTx = prev.bankTransactions;
        let nextCards = prev.creditCards;
        let nextCardTx = prev.creditCardTransactions;

        if (tx.bankAccountId) {
          const delta = tx.type === 'income' ? tx.amountMinor : -tx.amountMinor;
          nextBankAccounts = prev.bankAccounts.map((a) =>
            a.id === tx.bankAccountId
              ? { ...a, currentBalanceMinor: a.currentBalanceMinor + delta, updatedAt: now }
              : a
          );
          const btx: BankTransaction = {
            id: generateId('btx'),
            accountId: tx.bankAccountId,
            type: tx.type === 'income' ? 'deposit' : 'withdrawal',
            date: tx.date,
            amountMinor: tx.amountMinor,
            balanceDeltaMinor: delta,
            linkedTransactionId: txId,
            description: tx.description,
            notes: tx.notes,
            createdAt: now,
          };
          nextBankTx = [btx, ...prev.bankTransactions];
        }

        if (tx.creditCardId && tx.type === 'expense') {
          nextCards = prev.creditCards.map((c) =>
            c.id === tx.creditCardId
              ? {
                  ...c,
                  currentOutstandingMinor: c.currentOutstandingMinor + tx.amountMinor,
                  updatedAt: now,
                }
              : c
          );
          const ctx: CreditCardTransaction = {
            id: generateId('ctx'),
            cardId: tx.creditCardId,
            kind: 'purchase',
            date: tx.date,
            amountMinor: tx.amountMinor,
            description: tx.description,
            categoryId: tx.categoryId,
            linkedTransactionId: txId,
            notes: tx.notes,
            createdAt: now,
          };
          nextCardTx = [ctx, ...prev.creditCardTransactions];
        }

        return {
          ...prev,
          transactions: [created, ...prev.transactions],
          bankAccounts: nextBankAccounts,
          bankTransactions: nextBankTx,
          creditCards: nextCards,
          creditCardTransactions: nextCardTx,
        };
      });

      notify(`${tx.type === 'income' ? 'Income' : 'Expense'} added successfully.`);
    },
    [notify]
  );

  const updateTransaction = useCallback(
    (id: string, updates: Partial<Transaction>) => {
      const now = new Date().toISOString();
      setData((prev) => {
        const oldTx = prev.transactions.find((t) => t.id === id);
        if (!oldTx) return prev;
        const newTx: Transaction = { ...oldTx, ...updates, updatedAt: now };

        // Reverse old bank/card impact, apply new if changed
        let nextBankAccounts = prev.bankAccounts;
        let nextBankTx = prev.bankTransactions.filter((b) => b.linkedTransactionId !== id);
        if (oldTx.bankAccountId) {
          const oldDelta = oldTx.type === 'income' ? oldTx.amountMinor : -oldTx.amountMinor;
          nextBankAccounts = nextBankAccounts.map((a) =>
            a.id === oldTx.bankAccountId
              ? { ...a, currentBalanceMinor: a.currentBalanceMinor - oldDelta, updatedAt: now }
              : a
          );
        }
        if (newTx.bankAccountId) {
          const newDelta = newTx.type === 'income' ? newTx.amountMinor : -newTx.amountMinor;
          nextBankAccounts = nextBankAccounts.map((a) =>
            a.id === newTx.bankAccountId
              ? { ...a, currentBalanceMinor: a.currentBalanceMinor + newDelta, updatedAt: now }
              : a
          );
          nextBankTx = [
            {
              id: generateId('btx'),
              accountId: newTx.bankAccountId,
              type: newTx.type === 'income' ? 'deposit' : 'withdrawal',
              date: newTx.date,
              amountMinor: newTx.amountMinor,
              balanceDeltaMinor: newDelta,
              linkedTransactionId: id,
              description: newTx.description,
              notes: newTx.notes,
              createdAt: now,
            },
            ...nextBankTx,
          ];
        }

        return {
          ...prev,
          transactions: prev.transactions.map((t) => (t.id === id ? newTx : t)),
          bankAccounts: nextBankAccounts,
          bankTransactions: nextBankTx,
        };
      });
      notify('Transaction updated.');
    },
    [notify]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      setData((prev) => {
        const oldTx = prev.transactions.find((t) => t.id === id);
        let nextBankAccounts = prev.bankAccounts;
        if (oldTx?.bankAccountId) {
          const oldDelta = oldTx.type === 'income' ? oldTx.amountMinor : -oldTx.amountMinor;
          nextBankAccounts = nextBankAccounts.map((a) =>
            a.id === oldTx.bankAccountId
              ? { ...a, currentBalanceMinor: a.currentBalanceMinor - oldDelta, updatedAt: now }
              : a
          );
        }
        return {
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== id),
          bankAccounts: nextBankAccounts,
          bankTransactions: prev.bankTransactions.filter((b) => b.linkedTransactionId !== id),
        };
      });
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
          bankAccountId: undefined,
          creditCardId: undefined,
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

  // ==========================================
  // CATEGORIES & BUDGETS & RECURRING & PM
  // ==========================================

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
        notes: target.notes
          ? `Recurring (${target.dueDate}): ${target.notes}`
          : `Recurring payment for ${target.dueDate}`,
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

      notify(`Marked "${target.name}" as paid. Next due: ${nextDue}`);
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

  // ==========================================
  // MODULE 1: BANK ACCOUNTS
  // ==========================================

  const addBankAccount = useCallback(
    (acc: Omit<BankAccount, 'id' | 'currentBalanceMinor' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const created: BankAccount = {
        ...acc,
        id: generateId('bank'),
        maskedAccountNumber: maskAccountNumber(acc.maskedAccountNumber),
        currentBalanceMinor: acc.openingBalanceMinor,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, bankAccounts: [...prev.bankAccounts, created] }));
      notify(`Bank account "${acc.nickname}" added.`);
    },
    [notify]
  );

  const updateBankAccount = useCallback(
    (id: string, updates: Partial<BankAccount>) => {
      setData((prev) => ({
        ...prev,
        bankAccounts: prev.bankAccounts.map((a) =>
          a.id === id
            ? {
                ...a,
                ...updates,
                maskedAccountNumber:
                  updates.maskedAccountNumber !== undefined
                    ? maskAccountNumber(updates.maskedAccountNumber)
                    : a.maskedAccountNumber,
                updatedAt: new Date().toISOString(),
              }
            : a
        ),
      }));
      notify('Bank account updated.');
    },
    [notify]
  );

  const deleteBankAccount = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        bankAccounts: prev.bankAccounts.filter((a) => a.id !== id),
        bankTransactions: prev.bankTransactions.filter((t) => t.accountId !== id),
      }));
      notify('Bank account deleted.', 'info');
    },
    [notify]
  );

  const recordBankDepositOrWithdrawal = useCallback(
    (params: {
      accountId: string;
      type: 'deposit' | 'withdrawal' | 'adjustment';
      date: string;
      amountMinor: number;
      description: string;
      notes?: string;
    }) => {
      const now = new Date().toISOString();
      const delta =
        params.type === 'deposit'
          ? Math.abs(params.amountMinor)
          : params.type === 'withdrawal'
          ? -Math.abs(params.amountMinor)
          : params.amountMinor; // adjustment can be +/-

      const btx: BankTransaction = {
        id: generateId('btx'),
        accountId: params.accountId,
        type: params.type,
        date: params.date,
        amountMinor: Math.abs(params.amountMinor),
        balanceDeltaMinor: delta,
        description: params.description,
        notes: params.notes,
        createdAt: now,
      };

      setData((prev) => ({
        ...prev,
        bankAccounts: prev.bankAccounts.map((a) =>
          a.id === params.accountId
            ? { ...a, currentBalanceMinor: a.currentBalanceMinor + delta, updatedAt: now }
            : a
        ),
        bankTransactions: [btx, ...prev.bankTransactions],
      }));
      notify(`Bank ${params.type} recorded.`);
    },
    [notify]
  );

  const transferBetweenBankAccounts = useCallback(
    (params: {
      fromAccountId: string;
      toAccountId: string;
      date: string;
      amountMinor: number;
      description: string;
      notes?: string;
    }): boolean => {
      if (params.fromAccountId === params.toAccountId) {
        notify('Source and destination accounts must be different.', 'error');
        return false;
      }
      if (params.amountMinor <= 0) {
        notify('Transfer amount must be greater than zero.', 'error');
        return false;
      }

      const now = new Date().toISOString();
      const outTx: BankTransaction = {
        id: generateId('btx'),
        accountId: params.fromAccountId,
        type: 'transfer_out',
        date: params.date,
        amountMinor: params.amountMinor,
        balanceDeltaMinor: -params.amountMinor,
        relatedAccountId: params.toAccountId,
        description: params.description || 'Account Transfer',
        notes: params.notes,
        createdAt: now,
      };
      const inTx: BankTransaction = {
        id: generateId('btx'),
        accountId: params.toAccountId,
        type: 'transfer_in',
        date: params.date,
        amountMinor: params.amountMinor,
        balanceDeltaMinor: params.amountMinor,
        relatedAccountId: params.fromAccountId,
        description: params.description || 'Account Transfer',
        notes: params.notes,
        createdAt: now,
      };

      // Self-transfer: updates bank balances ONLY; never counted as income/expense!
      setData((prev) => ({
        ...prev,
        bankAccounts: prev.bankAccounts.map((a) => {
          if (a.id === params.fromAccountId) {
            return {
              ...a,
              currentBalanceMinor: a.currentBalanceMinor - params.amountMinor,
              updatedAt: now,
            };
          }
          if (a.id === params.toAccountId) {
            return {
              ...a,
              currentBalanceMinor: a.currentBalanceMinor + params.amountMinor,
              updatedAt: now,
            };
          }
          return a;
        }),
        bankTransactions: [inTx, outTx, ...prev.bankTransactions],
      }));
      notify('Transfer completed (excluded from income/expense reports).');
      return true;
    },
    [notify]
  );

  // ==========================================
  // MODULE 2: LOANS
  // ==========================================

  const addLoan = useCallback(
    (loan: Omit<Loan, 'id' | 'paidDueDates' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const created: Loan = {
        ...loan,
        id: generateId('loan'),
        paidDueDates: [],
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, loans: [...prev.loans, created] }));
      notify(`Loan "${loan.name}" added.`);
    },
    [notify]
  );

  const updateLoan = useCallback(
    (id: string, updates: Partial<Loan>) => {
      setData((prev) => ({
        ...prev,
        loans: prev.loans.map((l) =>
          l.id === id ? { ...l, ...updates, updatedAt: new Date().toISOString() } : l
        ),
      }));
      notify('Loan updated.');
    },
    [notify]
  );

  const deleteLoan = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        loans: prev.loans.filter((l) => l.id !== id),
        loanPayments: prev.loanPayments.filter((p) => p.loanId !== id),
      }));
      notify('Loan deleted.', 'info');
    },
    [notify]
  );

  const recordLoanPayment = useCallback(
    (params: {
      loanId: string;
      paymentDate: string;
      dueDate?: string;
      totalAmountMinor: number;
      principalComponentMinor: number;
      interestComponentMinor: number;
      paymentType: 'emi' | 'prepayment';
      bankAccountId?: string;
      createExpenseTransaction: boolean;
      notes?: string;
    }): boolean => {
      const loan = data.loans.find((l) => l.id === params.loanId);
      if (!loan) return false;

      if (params.paymentType === 'emi' && params.dueDate && loan.paidDueDates.includes(params.dueDate)) {
        notify(`EMI for due date ${params.dueDate} was already recorded.`, 'warning');
        return false;
      }

      const now = new Date().toISOString();
      let linkedTxId: string | undefined;

      setData((prev) => {
        let nextTransactions = prev.transactions;
        let nextBankAccounts = prev.bankAccounts;
        let nextBankTx = prev.bankTransactions;

        if (params.createExpenseTransaction) {
          linkedTxId = generateId('tx');
          const tx: Transaction = {
            id: linkedTxId,
            type: 'expense',
            date: params.paymentDate,
            amountMinor: params.totalAmountMinor,
            categoryId: 'exp-financial',
            subcategoryName: 'Loan EMI',
            paymentMethodId: params.bankAccountId ? 'pm-bank' : 'pm-other',
            bankAccountId: params.bankAccountId,
            description: `${loan.name} (${params.paymentType === 'emi' ? 'EMI' : 'Prepayment'})`,
            notes: `Principal: ${(params.principalComponentMinor / 100).toFixed(2)}, Interest: ${(
              params.interestComponentMinor / 100
            ).toFixed(2)}`,
            createdAt: now,
            updatedAt: now,
          };
          nextTransactions = [tx, ...prev.transactions];
        }

        if (params.bankAccountId) {
          nextBankAccounts = prev.bankAccounts.map((a) =>
            a.id === params.bankAccountId
              ? {
                  ...a,
                  currentBalanceMinor: a.currentBalanceMinor - params.totalAmountMinor,
                  updatedAt: now,
                }
              : a
          );
          nextBankTx = [
            {
              id: generateId('btx'),
              accountId: params.bankAccountId,
              type: 'withdrawal',
              date: params.paymentDate,
              amountMinor: params.totalAmountMinor,
              balanceDeltaMinor: -params.totalAmountMinor,
              linkedTransactionId: linkedTxId,
              description: `Loan Payment: ${loan.name}`,
              createdAt: now,
            },
            ...prev.bankTransactions,
          ];
        }

        const payment: LoanPayment = {
          id: generateId('lpay'),
          loanId: loan.id,
          paymentDate: params.paymentDate,
          dueDate: params.dueDate,
          totalAmountMinor: params.totalAmountMinor,
          principalComponentMinor: params.principalComponentMinor,
          interestComponentMinor: params.interestComponentMinor,
          paymentType: params.paymentType,
          bankAccountId: params.bankAccountId,
          linkedTransactionId: linkedTxId,
          notes: params.notes,
          createdAt: now,
        };

        const newOutstanding = Math.max(
          0,
          loan.outstandingPrincipalMinor - params.principalComponentMinor
        );
        const nextDue =
          params.paymentType === 'emi' && params.dueDate
            ? advanceLoanDueDate(params.dueDate, loan.frequency)
            : loan.nextDueDate;

        return {
          ...prev,
          transactions: nextTransactions,
          bankAccounts: nextBankAccounts,
          bankTransactions: nextBankTx,
          loanPayments: [payment, ...prev.loanPayments],
          loans: prev.loans.map((l) =>
            l.id === loan.id
              ? {
                  ...l,
                  outstandingPrincipalMinor: newOutstanding,
                  nextDueDate: nextDue,
                  status: newOutstanding === 0 ? 'closed' : l.status,
                  paidDueDates:
                    params.paymentType === 'emi' && params.dueDate
                      ? [...l.paidDueDates, params.dueDate]
                      : l.paidDueDates,
                  updatedAt: now,
                }
              : l
          ),
        };
      });

      notify(`Loan ${params.paymentType === 'emi' ? 'EMI' : 'prepayment'} recorded.`);
      return true;
    },
    [data.loans, notify]
  );

  // ==========================================
  // MODULE 3: CREDIT CARDS
  // ==========================================

  const addCreditCard = useCallback(
    (card: Omit<CreditCard, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const created: CreditCard = {
        ...card,
        lastFourDigits: card.lastFourDigits.replace(/\D/g, '').slice(-4).padStart(4, '0'),
        id: generateId('cc'),
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, creditCards: [...prev.creditCards, created] }));
      notify(`Credit card "${card.nickname}" added.`);
    },
    [notify]
  );

  const updateCreditCard = useCallback(
    (id: string, updates: Partial<CreditCard>) => {
      setData((prev) => ({
        ...prev,
        creditCards: prev.creditCards.map((c) =>
          c.id === id
            ? {
                ...c,
                ...updates,
                lastFourDigits: updates.lastFourDigits
                  ? updates.lastFourDigits.replace(/\D/g, '').slice(-4).padStart(4, '0')
                  : c.lastFourDigits,
                updatedAt: new Date().toISOString(),
              }
            : c
        ),
      }));
      notify('Credit card updated.');
    },
    [notify]
  );

  const deleteCreditCard = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        creditCards: prev.creditCards.filter((c) => c.id !== id),
        creditCardTransactions: prev.creditCardTransactions.filter((t) => t.cardId !== id),
      }));
      notify('Credit card deleted.', 'info');
    },
    [notify]
  );

  const recordCreditCardActivity = useCallback(
    (params: {
      cardId: string;
      kind: 'purchase' | 'payment' | 'refund';
      date: string;
      amountMinor: number;
      description: string;
      categoryId?: string;
      bankAccountId?: string;
      recordAsExpense?: boolean;
      notes?: string;
    }) => {
      const card = data.creditCards.find((c) => c.id === params.cardId);
      if (!card) return;
      const now = new Date().toISOString();

      setData((prev) => {
        let nextTransactions = prev.transactions;
        let nextBankAccounts = prev.bankAccounts;
        let nextBankTx = prev.bankTransactions;
        let linkedTxId: string | undefined;

        // Purchase can be recorded as an expense; Payment is a liability settlement (never double-counted as expense!)
        if (params.kind === 'purchase' && params.recordAsExpense !== false) {
          linkedTxId = generateId('tx');
          nextTransactions = [
            {
              id: linkedTxId,
              type: 'expense',
              date: params.date,
              amountMinor: params.amountMinor,
              categoryId: params.categoryId || 'exp-other',
              paymentMethodId: 'pm-credit',
              creditCardId: card.id,
              description: `${params.description} (${card.nickname})`,
              notes: params.notes,
              createdAt: now,
              updatedAt: now,
            },
            ...prev.transactions,
          ];
        }

        // Bill payment can withdraw from a bank account without creating a duplicate expense
        if (params.kind === 'payment' && params.bankAccountId) {
          nextBankAccounts = prev.bankAccounts.map((a) =>
            a.id === params.bankAccountId
              ? {
                  ...a,
                  currentBalanceMinor: a.currentBalanceMinor - params.amountMinor,
                  updatedAt: now,
                }
              : a
          );
          nextBankTx = [
            {
              id: generateId('btx'),
              accountId: params.bankAccountId,
              type: 'withdrawal',
              date: params.date,
              amountMinor: params.amountMinor,
              balanceDeltaMinor: -params.amountMinor,
              description: `Credit Card Bill Settlement: ${card.nickname}`,
              notes: params.notes,
              createdAt: now,
            },
            ...prev.bankTransactions,
          ];
        }

        const cctx: CreditCardTransaction = {
          id: generateId('ctx'),
          cardId: card.id,
          kind: params.kind,
          date: params.date,
          amountMinor: params.amountMinor,
          description: params.description,
          categoryId: params.categoryId,
          bankAccountId: params.bankAccountId,
          linkedTransactionId: linkedTxId,
          notes: params.notes,
          createdAt: now,
        };

        const nextCards = prev.creditCards.map((c) => {
          if (c.id !== card.id) return c;
          if (params.kind === 'purchase') {
            return {
              ...c,
              currentOutstandingMinor: c.currentOutstandingMinor + params.amountMinor,
              updatedAt: now,
            };
          }
          // payment or refund reduces outstanding
          const newOut = Math.max(0, c.currentOutstandingMinor - params.amountMinor);
          const newTotalDue = Math.max(0, c.totalDueMinor - params.amountMinor);
          const newMinDue =
            params.kind === 'payment'
              ? Math.max(0, c.minimumDueMinor - params.amountMinor)
              : c.minimumDueMinor;
          return {
            ...c,
            currentOutstandingMinor: newOut,
            totalDueMinor: newTotalDue,
            minimumDueMinor: newMinDue,
            updatedAt: now,
          };
        });

        return {
          ...prev,
          transactions: nextTransactions,
          bankAccounts: nextBankAccounts,
          bankTransactions: nextBankTx,
          creditCards: nextCards,
          creditCardTransactions: [cctx, ...prev.creditCardTransactions],
        };
      });

      notify(
        params.kind === 'payment'
          ? 'Credit card bill payment recorded (liability settled).'
          : params.kind === 'refund'
          ? 'Credit card refund recorded.'
          : 'Credit card purchase recorded.'
      );
    },
    [data.creditCards, notify]
  );

  // ==========================================
  // MODULE 4: INVESTMENTS & SIPS
  // ==========================================

  const addInvestment = useCallback(
    (inv: Omit<Investment, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const invId = generateId('inv');
      const created: Investment = {
        ...inv,
        id: invId,
        createdAt: now,
        updatedAt: now,
      };
      const initialFlow: InvestmentCashFlow = {
        id: generateId('icf'),
        investmentId: invId,
        type: 'contribution',
        date: inv.purchaseDate,
        amountMinor: inv.investedAmountMinor,
        notes: 'Initial investment',
        createdAt: now,
      };
      setData((prev) => ({
        ...prev,
        investments: [...prev.investments, created],
        investmentCashFlows:
          inv.investedAmountMinor > 0
            ? [initialFlow, ...prev.investmentCashFlows]
            : prev.investmentCashFlows,
      }));
      notify(`Investment "${inv.name}" added.`);
    },
    [notify]
  );

  const updateInvestment = useCallback(
    (id: string, updates: Partial<Investment>) => {
      setData((prev) => ({
        ...prev,
        investments: prev.investments.map((i) =>
          i.id === id ? { ...i, ...updates, updatedAt: new Date().toISOString() } : i
        ),
      }));
      notify('Investment updated.');
    },
    [notify]
  );

  const deleteInvestment = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        investments: prev.investments.filter((i) => i.id !== id),
        investmentCashFlows: prev.investmentCashFlows.filter((f) => f.investmentId !== id),
      }));
      notify('Investment deleted.', 'info');
    },
    [notify]
  );

  const recordInvestmentCashFlow = useCallback(
    (params: {
      investmentId: string;
      type: 'contribution' | 'withdrawal' | 'return';
      date: string;
      amountMinor: number;
      bankAccountId?: string;
      notes?: string;
    }) => {
      const now = new Date().toISOString();
      const flow: InvestmentCashFlow = {
        id: generateId('icf'),
        investmentId: params.investmentId,
        type: params.type,
        date: params.date,
        amountMinor: params.amountMinor,
        bankAccountId: params.bankAccountId,
        notes: params.notes,
        createdAt: now,
      };

      setData((prev) => {
        let nextBankAccounts = prev.bankAccounts;
        let nextBankTx = prev.bankTransactions;

        if (params.bankAccountId) {
          const delta =
            params.type === 'contribution' ? -params.amountMinor : params.amountMinor;
          nextBankAccounts = prev.bankAccounts.map((a) =>
            a.id === params.bankAccountId
              ? { ...a, currentBalanceMinor: a.currentBalanceMinor + delta, updatedAt: now }
              : a
          );
          nextBankTx = [
            {
              id: generateId('btx'),
              accountId: params.bankAccountId,
              type: params.type === 'contribution' ? 'withdrawal' : 'deposit',
              date: params.date,
              amountMinor: params.amountMinor,
              balanceDeltaMinor: delta,
              description: `Investment ${params.type}`,
              notes: params.notes,
              createdAt: now,
            },
            ...prev.bankTransactions,
          ];
        }

        const nextInvestments = prev.investments.map((i) => {
          if (i.id !== params.investmentId) return i;
          if (params.type === 'contribution') {
            return {
              ...i,
              investedAmountMinor: i.investedAmountMinor + params.amountMinor,
              currentValueMinor: i.currentValueMinor + params.amountMinor,
              updatedAt: now,
            };
          }
          if (params.type === 'withdrawal') {
            return {
              ...i,
              currentValueMinor: Math.max(0, i.currentValueMinor - params.amountMinor),
              updatedAt: now,
            };
          }
          return i;
        });

        return {
          ...prev,
          investments: nextInvestments,
          investmentCashFlows: [flow, ...prev.investmentCashFlows],
          bankAccounts: nextBankAccounts,
          bankTransactions: nextBankTx,
        };
      });

      notify(`Investment ${params.type} recorded.`);
    },
    [notify]
  );

  const addSipPlan = useCallback(
    (sip: Omit<SipPlan, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const created: SipPlan = {
        ...sip,
        id: generateId('sip'),
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, sips: [...prev.sips, created] }));
      notify(`SIP "${sip.name}" added.`);
    },
    [notify]
  );

  const updateSipPlan = useCallback(
    (id: string, updates: Partial<SipPlan>) => {
      setData((prev) => ({
        ...prev,
        sips: prev.sips.map((s) =>
          s.id === id ? { ...s, ...updates, updatedAt: new Date().toISOString() } : s
        ),
      }));
      notify('SIP plan updated.');
    },
    [notify]
  );

  const recordSipInstallment = useCallback(
    (sipId: string, date = getTodayISO()) => {
      const sip = data.sips.find((s) => s.id === sipId);
      if (!sip) return;
      const now = new Date().toISOString();
      const nextDate = calculateNextDueDate(
        sip.nextSipDate || date,
        sip.frequency === 'weekly' ? 'weekly' : sip.frequency === 'quarterly' ? 'quarterly' : 'monthly'
      );

      setData((prev) => ({
        ...prev,
        sips: prev.sips.map((s) =>
          s.id === sipId
            ? {
                ...s,
                completedInstallments: s.completedInstallments + 1,
                totalInvestedMinor: s.totalInvestedMinor + s.monthlyAmountMinor,
                currentPortfolioValueMinor: s.currentPortfolioValueMinor + s.monthlyAmountMinor,
                nextSipDate: nextDate,
                updatedAt: now,
              }
            : s
        ),
      }));
      notify(`SIP installment recorded for "${sip.name}". Next SIP: ${nextDate}`);
    },
    [data.sips, notify]
  );

  // ==========================================
  // SETTINGS & BACKUP
  // ==========================================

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
        addBankAccount,
        updateBankAccount,
        deleteBankAccount,
        recordBankDepositOrWithdrawal,
        transferBetweenBankAccounts,
        addLoan,
        updateLoan,
        deleteLoan,
        recordLoanPayment,
        addCreditCard,
        updateCreditCard,
        deleteCreditCard,
        recordCreditCardActivity,
        addInvestment,
        updateInvestment,
        deleteInvestment,
        recordInvestmentCashFlow,
        addSipPlan,
        updateSipPlan,
        recordSipInstallment,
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
