import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Calendar,
  PiggyBank,
  PieChart as PieIcon,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFinance } from '../context/FinanceContext';
import type { DateFilterPreset, NavigationTab } from '../types/finance';
import {
  calculateCategoryTotals,
  calculateMonthlySpending,
  calculateTotalExpenses,
  calculateTotalIncome,
  evaluateBudget,
  evaluateRecurringSchedules,
  filterTransactionsByRange,
  getBudgetForMonth,
  getCategoryNameMap,
  getDailyTrend,
  getMonthlyTrend,
} from '../utils/calculations';
import { formatCompactCurrency, formatCurrency } from '../utils/currency';
import {
  formatDisplayDate,
  formatMonthLabel,
  getCurrentMonthKey,
  getDateRangeForPreset,
  getTodayISO,
} from '../utils/dates';

interface DashboardProps {
  onNavigate: (tab: NavigationTab) => void;
}

export function Dashboard({ onNavigate }: DashboardProps) {
  const { data, loadDemoData } = useFinance();
  const [preset, setPreset] = useState<DateFilterPreset>(data.settings.defaultDashboardPeriod);
  const [customStart, setCustomStart] = useState(getTodayISO());
  const [customEnd, setCustomEnd] = useState(getTodayISO());

  const { currency, customCurrencySymbol, dateFormat, warningThresholds } = data.settings;

  const range = useMemo(
    () => getDateRangeForPreset(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const filteredTx = useMemo(
    () => filterTransactionsByRange(data.transactions, range.start, range.end),
    [data.transactions, range.start, range.end]
  );

  const totalIncomeMinor = useMemo(() => calculateTotalIncome(filteredTx), [filteredTx]);
  const totalExpensesMinor = useMemo(() => calculateTotalExpenses(filteredTx), [filteredTx]);
  const remainingBalanceMinor = totalIncomeMinor - totalExpensesMinor;
  const savingsMinor = Math.max(0, remainingBalanceMinor);

  const currentMonthKey = getCurrentMonthKey();
  const currentBudget = getBudgetForMonth(data.budgets, currentMonthKey);
  const currentMonthSpentMinor = useMemo(
    () => calculateMonthlySpending(data.transactions, currentMonthKey),
    [data.transactions, currentMonthKey]
  );
  const budgetSummary = evaluateBudget(
    currentBudget?.overallLimitMinor || 0,
    currentMonthSpentMinor,
    warningThresholds
  );

  const catMap = useMemo(
    () => getCategoryNameMap(data.incomeCategories, data.expenseCategories),
    [data.incomeCategories, data.expenseCategories]
  );

  const categoryDistribution = useMemo(() => {
    const totals = calculateCategoryTotals(filteredTx, 'expense');
    return Object.entries(totals)
      .map(([catId, amountMinor]) => ({
        name: catMap[catId]?.name || 'Other',
        color: catMap[catId]?.color || '#64748b',
        value: amountMinor / 100,
        amountMinor,
      }))
      .sort((a, b) => b.amountMinor - a.amountMinor);
  }, [filteredTx, catMap]);

  const dailyTrendData = useMemo(
    () => getDailyTrend(data.transactions, range.start, range.end),
    [data.transactions, range.start, range.end]
  );

  const monthlyTrendData = useMemo(
    () => getMonthlyTrend(data.transactions, 6),
    [data.transactions]
  );

  const incomeVsExpenseChart = useMemo(
    () => [
      {
        name: range.label,
        Income: totalIncomeMinor / 100,
        Expenses: totalExpensesMinor / 100,
      },
    ],
    [range.label, totalIncomeMinor, totalExpensesMinor]
  );

  const recentTransactions = useMemo(
    () => [...filteredTx].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [filteredTx]
  );

  const recurringAlerts = useMemo(
    () => evaluateRecurringSchedules(data.recurringExpenses),
    [data.recurringExpenses]
  );
  const dueSoonAlerts = recurringAlerts.filter((a) => a.isWithinReminderWindow);

  const categoryBudgetWarnings = useMemo(() => {
    if (!currentBudget) return [];
    const monthTx = data.transactions.filter((t) => t.date.startsWith(currentMonthKey));
    const totals = calculateCategoryTotals(monthTx, 'expense');
    return Object.entries(currentBudget.categoryLimitsMinor)
      .filter(([, limit]) => limit > 0)
      .map(([catId, limit]) => {
        const spent = totals[catId] || 0;
        const evalResult = evaluateBudget(limit, spent, warningThresholds);
        return {
          catId,
          name: catMap[catId]?.name || 'Category',
          ...evalResult,
        };
      })
      .filter((w) => w.status !== 'normal');
  }, [currentBudget, data.transactions, currentMonthKey, warningThresholds, catMap]);

  return (
    <div className="space-y-6">
      {/* Empty State / Optional Demo Banner */}
      {data.transactions.length === 0 && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-5 sm:flex-row sm:items-center dark:border-indigo-900 dark:bg-indigo-950/40">
          <div>
            <h2 className="text-base font-semibold text-indigo-950 dark:text-indigo-100">
              Welcome to {data.settings.appName}
            </h2>
            <p className="mt-1 text-sm text-indigo-800 dark:text-indigo-300">
              Start by adding your first income or expense, or load optional sample data to explore all charts and budgets.
            </p>
          </div>
          <button
            type="button"
            onClick={loadDemoData}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Sparkles className="h-4 w-4" />
            Load Demo Data
          </button>
        </div>
      )}

      {/* Period Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <Calendar className="h-4 w-4 text-slate-400" />
          <span className="font-medium">Selected Period:</span>
          <span className="font-semibold text-slate-900 dark:text-white">
            {formatDisplayDate(range.start, dateFormat)} — {formatDisplayDate(range.end, dateFormat)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['today', 'Today'],
              ['this-week', 'This Week'],
              ['this-month', 'This Month'],
              ['previous-month', 'Previous Month'],
              ['custom', 'Custom'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPreset(key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                preset === key
                  ? 'bg-slate-900 text-white dark:bg-indigo-600'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}

          {preset === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          )}
        </div>
      </div>

      {/* Budget Warnings & In-App Reminders */}
      {(budgetSummary.status !== 'normal' ||
        categoryBudgetWarnings.length > 0 ||
        dueSoonAlerts.length > 0) && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {(budgetSummary.status !== 'normal' || categoryBudgetWarnings.length > 0) && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/40">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Budget Warnings ({formatMonthLabel(currentMonthKey)})</span>
              </div>
              <ul className="mt-2 space-y-1 text-xs text-amber-800 dark:text-amber-300">
                {budgetSummary.status !== 'normal' && (
                  <li>
                    Overall monthly budget is at <strong>{budgetSummary.utilizationPct}%</strong> (
                    {budgetSummary.status.replace('-', ' ')}).
                  </li>
                )}
                {categoryBudgetWarnings.map((w) => (
                  <li key={w.catId}>
                    <strong>{w.name}</strong>: {w.utilizationPct}% used (
                    {formatCurrency(w.spentMinor, currency, customCurrencySymbol)} /{' '}
                    {formatCurrency(w.limitMinor, currency, customCurrencySymbol)})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {dueSoonAlerts.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900 dark:bg-rose-950/40">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-rose-900 dark:text-rose-200">
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                  <span>Payment Reminders ({dueSoonAlerts.length})</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('recurring')}
                  className="text-xs font-semibold text-rose-700 underline dark:text-rose-300"
                >
                  Manage
                </button>
              </div>
              <ul className="mt-2 space-y-1 text-xs text-rose-800 dark:text-rose-300">
                {dueSoonAlerts.slice(0, 3).map((a) => (
                  <li key={a.recurring.id}>
                    <strong>{a.recurring.name}</strong> —{' '}
                    {formatCurrency(a.recurring.amountMinor, currency, customCurrencySymbol)} (
                    {a.isOverdue
                      ? `Overdue by ${Math.abs(a.daysUntilDue)}d`
                      : a.isDueToday
                      ? 'Due today'
                      : `Due in ${a.daysUntilDue}d`}
                    )
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          title="Total Income"
          value={formatCurrency(totalIncomeMinor, currency, customCurrencySymbol)}
          subtitle={range.label}
          icon={ArrowDownCircle}
          accent="emerald"
        />
        <SummaryCard
          title="Total Expenses"
          value={formatCurrency(totalExpensesMinor, currency, customCurrencySymbol)}
          subtitle={range.label}
          icon={ArrowUpCircle}
          accent="rose"
        />
        <SummaryCard
          title="Remaining Balance"
          value={formatCurrency(remainingBalanceMinor, currency, customCurrencySymbol)}
          subtitle="Income minus expenses"
          icon={Wallet}
          accent={remainingBalanceMinor >= 0 ? 'emerald' : 'rose'}
        />
        <SummaryCard
          title="Monthly Budget"
          value={
            currentBudget
              ? formatCurrency(currentBudget.overallLimitMinor, currency, customCurrencySymbol)
              : 'Not Set'
          }
          subtitle={formatMonthLabel(currentMonthKey)}
          icon={PieIcon}
          accent="indigo"
        />
        <SummaryCard
          title="Budget Utilization"
          value={`${budgetSummary.utilizationPct}%`}
          subtitle={
            currentBudget
              ? `Spent ${formatCompactCurrency(currentMonthSpentMinor, currency, customCurrencySymbol)}`
              : 'Set a budget to track'
          }
          icon={TrendingUp}
          accent={
            budgetSummary.status === 'exceeded'
              ? 'rose'
              : budgetSummary.status === 'normal'
              ? 'slate'
              : 'amber'
          }
        />
        <SummaryCard
          title="Savings Amount"
          value={formatCurrency(savingsMinor, currency, customCurrencySymbol)}
          subtitle={
            totalIncomeMinor > 0
              ? `${Math.round((savingsMinor / totalIncomeMinor) * 100)}% savings rate`
              : 'No income in period'
          }
          icon={PiggyBank}
          accent="emerald"
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard title="Income vs Expenses">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={incomeVsExpenseChart}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="Income" fill="#10b981" radius={[8, 8, 0, 0]} />
              <Bar dataKey="Expenses" fill="#f43f5e" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Category-wise Expense Distribution">
          {categoryDistribution.length === 0 ? (
            <EmptyChartState text="No expenses recorded in this period." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={categoryDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {categoryDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: number) =>
                    formatCurrency(Math.round(val * 100), currency, customCurrencySymbol)
                  }
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard title="Daily Expense Trend">
          {dailyTrendData.length === 0 ? (
            <EmptyChartState text="No daily transactions in this period." />
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={dailyTrendData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="expense"
                  name="Expense"
                  stroke="#f43f5e"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="income"
                  name="Income"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Monthly Expense Trend (Last 6 Months)">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={monthlyTrendData}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip />
              <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expense" name="Expense" fill="#f43f5e" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Bottom Row: Recent Transactions & Upcoming Recurring */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold">Recent Transactions</h3>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              View All
            </button>
          </div>
          {recentTransactions.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No transactions in selected period.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTransactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {tx.description}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {catMap[tx.categoryId]?.name || 'Category'} •{' '}
                      {formatDisplayDate(tx.date, dateFormat)}
                    </p>
                  </div>
                  <span
                    className={`ml-3 shrink-0 text-sm font-semibold ${
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amountMinor, currency, customCurrencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold">Upcoming Recurring Expenses</h3>
            <button
              type="button"
              onClick={() => onNavigate('recurring')}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Manage
            </button>
          </div>
          {recurringAlerts.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No active recurring expenses scheduled.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recurringAlerts.slice(0, 5).map(({ recurring, daysUntilDue, isOverdue }) => (
                <div key={recurring.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {recurring.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Due {formatDisplayDate(recurring.dueDate, dateFormat)} •{' '}
                      <span
                        className={
                          isOverdue
                            ? 'font-semibold text-rose-600 dark:text-rose-400'
                            : 'text-slate-500'
                        }
                      >
                        {isOverdue
                          ? `Overdue ${Math.abs(daysUntilDue)}d`
                          : daysUntilDue === 0
                          ? 'Due today'
                          : `In ${daysUntilDue}d`}
                      </span>
                    </p>
                  </div>
                  <span className="ml-3 shrink-0 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {formatCurrency(recurring.amountMinor, currency, customCurrencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: 'emerald' | 'rose' | 'amber' | 'indigo' | 'slate';
}) {
  const accentClasses = {
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  }[accent];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <div className={`rounded-xl p-2.5 ${accentClasses}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <h3 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
      {children}
    </div>
  );
}

function EmptyChartState({ text }: { text: string }) {
  return (
    <div className="flex h-[250px] items-center justify-center text-sm text-slate-400">
      {text}
    </div>
  );
}
