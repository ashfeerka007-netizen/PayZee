import type {
  Budget,
  BudgetWarningThresholds,
  ExpenseCategory,
  IncomeCategory,
  PaymentMethod,
  RecurringExpense,
  Transaction,
} from '../types/finance';
import { diffDaysISO, getMonthKey, getTodayISO } from './dates';

export type BudgetStatusLevel = 'normal' | 'warning' | 'near-limit' | 'exceeded';

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function filterTransactionsByRange(
  transactions: Transaction[],
  startDate: string,
  endDate: string
): Transaction[] {
  return transactions.filter((t) => t.date >= startDate && t.date <= endDate);
}

export function calculateTotalIncome(transactions: Transaction[]): number {
  return transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amountMinor, 0);
}

export function calculateTotalExpenses(transactions: Transaction[]): number {
  return transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amountMinor, 0);
}

export function calculateNetBalance(transactions: Transaction[]): number {
  return calculateTotalIncome(transactions) - calculateTotalExpenses(transactions);
}

export function calculateMonthlySpending(
  transactions: Transaction[],
  monthKey: string
): number {
  return transactions
    .filter((t) => t.type === 'expense' && getMonthKey(t.date) === monthKey)
    .reduce((sum, t) => sum + t.amountMinor, 0);
}

export function calculateMonthlyIncome(
  transactions: Transaction[],
  monthKey: string
): number {
  return transactions
    .filter((t) => t.type === 'income' && getMonthKey(t.date) === monthKey)
    .reduce((sum, t) => sum + t.amountMinor, 0);
}

export function calculateCategoryTotals(
  transactions: Transaction[],
  type: 'income' | 'expense'
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const t of transactions) {
    if (t.type !== type) continue;
    totals[t.categoryId] = (totals[t.categoryId] || 0) + t.amountMinor;
  }
  return totals;
}

export function calculatePaymentMethodTotals(
  transactions: Transaction[],
  type?: 'income' | 'expense'
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const t of transactions) {
    if (type && t.type !== type) continue;
    totals[t.paymentMethodId] = (totals[t.paymentMethodId] || 0) + t.amountMinor;
  }
  return totals;
}

export function calculateBudgetUtilization(
  spentMinor: number,
  limitMinor: number
): number {
  if (limitMinor <= 0) return 0;
  return Number(((spentMinor / limitMinor) * 100).toFixed(2));
}

export function getBudgetWarningLevel(
  utilizationPct: number,
  thresholds: BudgetWarningThresholds
): BudgetStatusLevel {
  if (utilizationPct >= thresholds.exceeded) return 'exceeded';
  if (utilizationPct >= thresholds.nearLimit) return 'near-limit';
  if (utilizationPct >= thresholds.warning) return 'warning';
  return 'normal';
}

export interface BudgetSummary {
  limitMinor: number;
  spentMinor: number;
  remainingMinor: number;
  overspentMinor: number;
  utilizationPct: number;
  status: BudgetStatusLevel;
}

export function evaluateBudget(
  limitMinor: number,
  spentMinor: number,
  thresholds: BudgetWarningThresholds
): BudgetSummary {
  const utilizationPct = calculateBudgetUtilization(spentMinor, limitMinor);
  const diff = limitMinor - spentMinor;
  return {
    limitMinor,
    spentMinor,
    remainingMinor: Math.max(0, diff),
    overspentMinor: Math.max(0, -diff),
    utilizationPct,
    status: limitMinor > 0 ? getBudgetWarningLevel(utilizationPct, thresholds) : 'normal',
  };
}

export function getBudgetForMonth(budgets: Budget[], monthKey: string): Budget | undefined {
  return budgets.find((b) => b.monthKey === monthKey);
}

export interface RecurringAlertItem {
  recurring: RecurringExpense;
  daysUntilDue: number; // negative = overdue, 0 = due today, positive = upcoming
  isOverdue: boolean;
  isDueToday: boolean;
  isWithinReminderWindow: boolean;
}

export function evaluateRecurringSchedules(
  recurringExpenses: RecurringExpense[],
  referenceDate = getTodayISO()
): RecurringAlertItem[] {
  return recurringExpenses
    .filter((r) => r.status === 'active')
    .map((recurring) => {
      const daysUntilDue = diffDaysISO(referenceDate, recurring.dueDate);
      const isOverdue = daysUntilDue < 0;
      const isDueToday = daysUntilDue === 0;
      const isWithinReminderWindow =
        daysUntilDue <= recurring.reminderLeadDays;
      return {
        recurring,
        daysUntilDue,
        isOverdue,
        isDueToday,
        isWithinReminderWindow,
      };
    })
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}

export function getDailyTrend(
  transactions: Transaction[],
  startDate: string,
  endDate: string
): Array<{ date: string; income: number; expense: number }> {
  const map = new Map<string, { income: number; expense: number }>();

  for (const t of transactions) {
    if (t.date < startDate || t.date > endDate) continue;
    const entry = map.get(t.date) || { income: 0, expense: 0 };
    if (t.type === 'income') entry.income += t.amountMinor;
    else entry.expense += t.amountMinor;
    map.set(t.date, entry);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, vals]) => ({
      date,
      income: vals.income / 100,
      expense: vals.expense / 100,
    }));
}

export function getMonthlyTrend(
  transactions: Transaction[],
  monthsCount = 6,
  referenceDate = getTodayISO()
): Array<{ monthKey: string; label: string; income: number; expense: number; savings: number }> {
  const [refY, refM] = referenceDate.split('-').map(Number);
  const result: Array<{ monthKey: string; label: string; income: number; expense: number; savings: number }> = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(refY, refM - 1 - i, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    const incomeMinor = calculateMonthlyIncome(transactions, monthKey);
    const expenseMinor = calculateMonthlySpending(transactions, monthKey);
    result.push({
      monthKey,
      label,
      income: incomeMinor / 100,
      expense: expenseMinor / 100,
      savings: (incomeMinor - expenseMinor) / 100,
    });
  }

  return result;
}

export function getCategoryNameMap(
  incomeCategories: IncomeCategory[],
  expenseCategories: ExpenseCategory[]
): Record<string, { name: string; color: string; icon: string }> {
  const map: Record<string, { name: string; color: string; icon: string }> = {};
  for (const c of incomeCategories) {
    map[c.id] = { name: c.name, color: c.color, icon: c.icon };
  }
  for (const c of expenseCategories) {
    map[c.id] = { name: c.name, color: c.color, icon: c.icon };
  }
  return map;
}

export function getPaymentMethodNameMap(
  methods: PaymentMethod[]
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const m of methods) {
    map[m.id] = m.name;
  }
  return map;
}
