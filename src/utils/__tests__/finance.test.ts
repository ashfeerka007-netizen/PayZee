import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../data/defaults';
import type { RecurringExpense, Transaction } from '../../types/finance';
import {
  calculateBudgetUtilization,
  calculateCategoryTotals,
  calculateTotalExpenses,
  calculateTotalIncome,
  evaluateBudget,
  evaluateRecurringSchedules,
} from '../calculations';
import { formatCurrency, fromMinorUnits, toMinorUnits } from '../currency';
import { calculateNextDueDate, getDateRangeForPreset } from '../dates';
import { buildTransactionsCSV, validateBackupJSON } from '../storage';

describe('Currency utilities (decimal-safe minor units)', () => {
  it('converts major units to integer minor units without float drift', () => {
    expect(toMinorUnits(19.99)).toBe(1999);
    expect(toMinorUnits('125000.50')).toBe(12500050);
    expect(fromMinorUnits(1999)).toBe(19.99);
  });

  it('formats INR with Indian numbering system', () => {
    const formatted = formatCurrency(12500000, 'INR');
    expect(formatted).toContain('1,25,000.00');
    expect(formatted).toContain('₹');
  });
});

describe('Financial calculations & budget evaluation', () => {
  const sampleTx: Transaction[] = [
    {
      id: 't1',
      type: 'income',
      date: '2026-11-01',
      amountMinor: 5000000,
      categoryId: 'inc-salary',
      paymentMethodId: 'pm-bank',
      description: 'Salary',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 't2',
      type: 'expense',
      date: '2026-11-05',
      amountMinor: 2200000,
      categoryId: 'exp-housing',
      paymentMethodId: 'pm-bank',
      description: 'Rent',
      createdAt: '',
      updatedAt: '',
    },
  ];

  it('computes totals and category breakdowns accurately', () => {
    expect(calculateTotalIncome(sampleTx)).toBe(5000000);
    expect(calculateTotalExpenses(sampleTx)).toBe(2200000);
    expect(calculateCategoryTotals(sampleTx, 'expense')).toEqual({
      'exp-housing': 2200000,
    });
  });

  it('evaluates budget utilization and warning thresholds', () => {
    expect(calculateBudgetUtilization(2200000, 3000000)).toBe(73.33);
    const evalWarn = evaluateBudget(3000000, 2200000, DEFAULT_SETTINGS.warningThresholds);
    expect(evalWarn.status).toBe('warning');
    expect(evalWarn.remainingMinor).toBe(800000);
    expect(evalWarn.overspentMinor).toBe(0);

    const evalExceeded = evaluateBudget(3000000, 3500000, DEFAULT_SETTINGS.warningThresholds);
    expect(evalExceeded.status).toBe('exceeded');
    expect(evalExceeded.overspentMinor).toBe(500000);
  });
});

describe('Recurring schedules & date utilities', () => {
  it('advances due dates across frequencies', () => {
    expect(calculateNextDueDate('2026-11-01', 'monthly')).toBe('2026-12-01');
    expect(calculateNextDueDate('2026-11-01', 'weekly')).toBe('2026-11-08');
    expect(calculateNextDueDate('2026-11-01', 'yearly')).toBe('2027-11-01');
    expect(calculateNextDueDate('2026-11-01', 'custom', 10)).toBe('2026-11-11');
  });

  it('identifies overdue and reminder-window recurring items', () => {
    const items: RecurringExpense[] = [
      {
        id: 'r1',
        name: 'Internet',
        categoryId: 'exp-housing',
        amountMinor: 99900,
        paymentMethodId: 'pm-upi',
        dueDate: '2026-11-25',
        frequency: 'monthly',
        reminderLeadDays: 3,
        status: 'active',
        paidDueDates: [],
        createdAt: '',
        updatedAt: '',
      },
    ];
    const alerts = evaluateRecurringSchedules(items, '2026-11-27');
    expect(alerts[0].isOverdue).toBe(true);
    expect(alerts[0].daysUntilDue).toBe(-2);
    expect(alerts[0].isWithinReminderWindow).toBe(true);
  });

  it('computes custom date ranges in sorted order', () => {
    const range = getDateRangeForPreset('custom', '2026-11-20', '2026-11-10');
    expect(range.start).toBe('2026-11-10');
    expect(range.end).toBe('2026-11-20');
  });
});

describe('Backup validation & CSV export', () => {
  it('rejects invalid JSON and accepts valid backup structure', () => {
    expect(validateBackupJSON('not-json').valid).toBe(false);
    expect(validateBackupJSON('{"foo": 1}').valid).toBe(false);

    const valid = validateBackupJSON(
      JSON.stringify({
        version: 1,
        transactions: [
          {
            id: 't1',
            type: 'expense',
            date: '2026-11-27',
            amountMinor: 5000,
            categoryId: 'exp-food',
            paymentMethodId: 'pm-cash',
            description: 'Lunch',
            createdAt: '',
            updatedAt: '',
          },
        ],
      })
    );
    expect(valid.valid).toBe(true);
    expect(valid.summary?.transactionsCount).toBe(1);
  });

  it('builds CSV with escaped cells', () => {
    const csv = buildTransactionsCSV(
      [
        {
          id: 't1',
          type: 'expense',
          date: '2026-11-27',
          amountMinor: 15050,
          categoryId: 'exp-food',
          paymentMethodId: 'pm-upi',
          description: 'Dinner, Café',
          createdAt: '',
          updatedAt: '',
        },
      ],
      [],
      [{ id: 'exp-food', name: 'Food', icon: 'Utensils', color: '#f97316', subcategories: [], isActive: true }],
      [{ id: 'pm-upi', name: 'UPI', icon: 'Smartphone', isActive: true }]
    );
    expect(csv).toContain('"Dinner, Café"');
    expect(csv).toContain('150.50');
  });
});
