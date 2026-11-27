import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_SETTINGS,
  SCHEMA_VERSION,
} from './defaults';
import type { AppData, Budget, RecurringExpense, Transaction } from '../types/finance';
import { addDaysISO, getCurrentMonthKey, getPreviousMonthKey, getTodayISO, toISODate } from '../utils/dates';

export function createDemoAppData(): AppData {
  const today = getTodayISO();
  const now = new Date();
  const currentMonth = getCurrentMonthKey();
  const prevMonth = getPreviousMonthKey(currentMonth);

  const d = (daysAgo: number) => addDaysISO(today, -daysAgo);
  const prevMonthDay = (day: number) => `${prevMonth}-${String(day).padStart(2, '0')}`;
  const currMonthDay = (day: number) => {
    const maxDay = Math.min(day, now.getDate());
    return `${currentMonth}-${String(Math.max(1, maxDay)).padStart(2, '0')}`;
  };

  const ts = now.toISOString();

  const transactions: Transaction[] = [
    {
      id: 'demo-t1',
      type: 'income',
      date: currMonthDay(1),
      amountMinor: 8500000,
      categoryId: 'inc-salary',
      paymentMethodId: 'pm-bank',
      description: 'Monthly Salary',
      notes: 'Primary employment salary',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-t2',
      type: 'income',
      date: d(4),
      amountMinor: 1500000,
      categoryId: 'inc-freelance',
      paymentMethodId: 'pm-upi',
      description: 'UI Consulting Project',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-t3',
      type: 'expense',
      date: currMonthDay(2),
      amountMinor: 1400000,
      categoryId: 'exp-housing',
      subcategoryName: 'Rent',
      paymentMethodId: 'pm-bank',
      description: 'Monthly Apartment Rent',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-t4',
      type: 'expense',
      date: d(2),
      amountMinor: 345000,
      categoryId: 'exp-food',
      subcategoryName: 'Groceries',
      paymentMethodId: 'pm-upi',
      description: 'Weekly Supermarket Groceries',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-t5',
      type: 'expense',
      date: d(1),
      amountMinor: 185000,
      categoryId: 'exp-transport',
      subcategoryName: 'Fuel',
      paymentMethodId: 'pm-credit',
      description: 'Petrol Refill',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-t6',
      type: 'expense',
      date: today,
      amountMinor: 64000,
      categoryId: 'exp-food',
      subcategoryName: 'Restaurant',
      paymentMethodId: 'pm-upi',
      description: 'Team Lunch',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-t7',
      type: 'expense',
      date: currMonthDay(5),
      amountMinor: 220000,
      categoryId: 'exp-housing',
      subcategoryName: 'Electricity',
      paymentMethodId: 'pm-netbanking',
      description: 'Electricity Bill',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-t8',
      type: 'expense',
      date: currMonthDay(7),
      amountMinor: 500000,
      categoryId: 'exp-financial',
      subcategoryName: 'Investments',
      paymentMethodId: 'pm-bank',
      description: 'Monthly Mutual Fund SIP',
      createdAt: ts,
      updatedAt: ts,
    },
    // Previous month transactions for comparison
    {
      id: 'demo-t9',
      type: 'income',
      date: prevMonthDay(1),
      amountMinor: 8500000,
      categoryId: 'inc-salary',
      paymentMethodId: 'pm-bank',
      description: 'Previous Month Salary',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-t10',
      type: 'expense',
      date: prevMonthDay(3),
      amountMinor: 1400000,
      categoryId: 'exp-housing',
      subcategoryName: 'Rent',
      paymentMethodId: 'pm-bank',
      description: 'Apartment Rent',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-t11',
      type: 'expense',
      date: prevMonthDay(14),
      amountMinor: 620000,
      categoryId: 'exp-food',
      subcategoryName: 'Groceries',
      paymentMethodId: 'pm-upi',
      description: 'Monthly Groceries',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-t12',
      type: 'expense',
      date: prevMonthDay(20),
      amountMinor: 410000,
      categoryId: 'exp-personal',
      subcategoryName: 'Healthcare',
      paymentMethodId: 'pm-debit',
      description: 'Dental Checkup',
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const budgets: Budget[] = [
    {
      id: 'demo-b1',
      monthKey: currentMonth,
      overallLimitMinor: 3500000,
      categoryLimitsMinor: {
        'exp-housing': 1700000,
        'exp-food': 600000,
        'exp-transport': 300000,
        'exp-personal': 400000,
        'exp-financial': 500000,
      },
      updatedAt: ts,
    },
    {
      id: 'demo-b2',
      monthKey: prevMonth,
      overallLimitMinor: 3500000,
      categoryLimitsMinor: {
        'exp-housing': 1700000,
        'exp-food': 650000,
        'exp-personal': 500000,
      },
      updatedAt: ts,
    },
  ];

  const recurringExpenses: RecurringExpense[] = [
    {
      id: 'demo-r1',
      name: 'House Rent',
      categoryId: 'exp-housing',
      subcategoryName: 'Rent',
      amountMinor: 1400000,
      paymentMethodId: 'pm-bank',
      dueDate: toISODate(new Date(now.getFullYear(), now.getMonth() + 1, 1)),
      frequency: 'monthly',
      reminderLeadDays: 3,
      status: 'active',
      notes: 'Pay before 5th of every month',
      paidDueDates: [],
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-r2',
      name: 'Internet Fiber Bill',
      categoryId: 'exp-housing',
      subcategoryName: 'Maintenance',
      amountMinor: 99900,
      paymentMethodId: 'pm-upi',
      dueDate: addDaysISO(today, 2),
      frequency: 'monthly',
      reminderLeadDays: 3,
      status: 'active',
      paidDueDates: [],
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'demo-r3',
      name: 'Health Insurance Premium',
      categoryId: 'exp-financial',
      subcategoryName: 'Insurance Premium',
      amountMinor: 125000,
      paymentMethodId: 'pm-credit',
      dueDate: addDaysISO(today, -1),
      frequency: 'yearly',
      reminderLeadDays: 7,
      status: 'active',
      paidDueDates: [],
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  return {
    version: SCHEMA_VERSION,
    transactions,
    incomeCategories: DEFAULT_INCOME_CATEGORIES,
    expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
    budgets,
    recurringExpenses,
    paymentMethods: DEFAULT_PAYMENT_METHODS,
    settings: DEFAULT_SETTINGS,
    reminderHistory: [],
    isDemoMode: true,
  };
}
