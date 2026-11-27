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
import { buildTransactionsCSV, migrateAppData, validateBackupJSON } from '../storage';
import {
  calculateAvailableCredit,
  calculateCombinedBankBalance,
  calculateCreditUtilization,
  calculateInvestmentPerformance,
  calculateNextEmiSplit,
  generateAmortizationSchedule,
  maskAccountNumber,
} from '../financeModules';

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

describe('Bank Accounts, Loans, Credit Cards & Investments', () => {
  it('masks bank account numbers and sums active balances', () => {
    expect(maskAccountNumber('123456789012')).toBe('****9012');
    expect(
      calculateCombinedBankBalance([
        {
          id: 'b1',
          bankName: 'HDFC',
          accountHolderName: 'Ashfeer',
          accountType: 'savings',
          nickname: 'Primary',
          openingBalanceMinor: 100000,
          currentBalanceMinor: 250000,
          openingDate: '2026-01-01',
          isActive: true,
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 'b2',
          bankName: 'SBI',
          accountHolderName: 'Ashfeer',
          accountType: 'savings',
          nickname: 'Inactive',
          openingBalanceMinor: 50000,
          currentBalanceMinor: 50000,
          openingDate: '2026-01-01',
          isActive: false,
          createdAt: '',
          updatedAt: '',
        },
      ])
    ).toBe(250000);
  });

  it('splits EMI into principal and interest and generates amortization schedule', () => {
    const split = calculateNextEmiSplit(10000000, 12, 111222, 'monthly', false);
    expect(split.interestMinor).toBe(100000);
    expect(split.principalMinor).toBe(11222);

    const freeSplit = calculateNextEmiSplit(100000, 0, 25000, 'monthly', true);
    expect(freeSplit.interestMinor).toBe(0);
    expect(freeSplit.principalMinor).toBe(25000);

    const schedule = generateAmortizationSchedule(
      {
        id: 'l1',
        name: 'Test Loan',
        lenderName: 'Bank',
        loanType: 'interest-free',
        originalPrincipalMinor: 100000,
        outstandingPrincipalMinor: 100000,
        interestRatePct: 0,
        interestType: 'interest-free',
        startDate: '2026-01-01',
        tenureMonths: 4,
        emiAmountMinor: 25000,
        nextDueDate: '2026-02-01',
        frequency: 'monthly',
        status: 'active',
        paidDueDates: [],
        createdAt: '',
        updatedAt: '',
      },
      12
    );
    expect(schedule).toHaveLength(4);
    expect(schedule[3].closingBalanceMinor).toBe(0);
  });

  it('computes credit card available credit and utilization', () => {
    const card = {
      id: 'c1',
      nickname: 'Regalia',
      bankIssuer: 'HDFC',
      network: 'Visa' as const,
      lastFourDigits: '4321',
      creditLimitMinor: 10000000,
      currentOutstandingMinor: 2500000,
      billingCycleDay: 15,
      statementGenDay: 18,
      paymentDueDate: '2026-12-05',
      minimumDueMinor: 125000,
      totalDueMinor: 2500000,
      reminderLeadDays: 3,
      isActive: true,
      createdAt: '',
      updatedAt: '',
    };
    expect(calculateAvailableCredit(card)).toBe(7500000);
    expect(calculateCreditUtilization(card)).toBe(25);
  });

  it('computes cash-flow accurate investment returns', () => {
    const perf = calculateInvestmentPerformance(
      {
        id: 'i1',
        category: 'stocks',
        name: 'TCS',
        investedAmountMinor: 1000000,
        currentValueMinor: 900000,
        purchaseDate: '2026-01-01',
        status: 'active',
        createdAt: '',
        updatedAt: '',
      },
      [
        {
          id: 'f1',
          investmentId: 'i1',
          type: 'contribution',
          date: '2026-01-01',
          amountMinor: 1000000,
          createdAt: '',
        },
        {
          id: 'f2',
          investmentId: 'i1',
          type: 'withdrawal',
          date: '2026-06-01',
          amountMinor: 250000,
          createdAt: '',
        },
        {
          id: 'f3',
          investmentId: 'i1',
          type: 'return',
          date: '2026-07-01',
          amountMinor: 50000,
          createdAt: '',
        },
      ]
    );
    // (9000 + 2500 + 500) - 10000 = +2000 (+20%)
    expect(perf.profitLossMinor).toBe(200000);
    expect(perf.returnsPct).toBe(20);
  });

  it('migrates v1 data cleanly to v2', () => {
    const migrated = migrateAppData({ version: 1, transactions: [] });
    expect(migrated.version).toBe(2);
    expect(migrated.bankAccounts).toEqual([]);
    expect(migrated.loans).toEqual([]);
    expect(migrated.creditCards).toEqual([]);
    expect(migrated.investments).toEqual([]);
  });
});
