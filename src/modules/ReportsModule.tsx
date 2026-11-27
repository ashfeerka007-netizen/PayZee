import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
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
import {
  calculateCategoryTotals,
  calculateTotalExpenses,
  calculateTotalIncome,
  evaluateBudget,
  getBudgetForMonth,
  getCategoryNameMap,
} from '../utils/calculations';
import { formatCurrency, fromMinorUnits } from '../utils/currency';
import {
  formatMonthLabel,
  getCurrentMonthKey,
  getPreviousMonthKey,
  getTodayISO,
} from '../utils/dates';
import { buildTransactionsCSV, downloadTextFile } from '../utils/storage';

type ReportTab = 'daily' | 'monthly' | 'annual' | 'custom';

export function ReportsModule() {
  const { data } = useFinance();
  const { currency, customCurrencySymbol, warningThresholds } = data.settings;

  const [tab, setTab] = useState<ReportTab>('monthly');
  const [selectedDay, setSelectedDay] = useState(getTodayISO());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [selectedYear, setSelectedYear] = useState(getTodayISO().slice(0, 4));
  const [customStart, setCustomStart] = useState(`${getCurrentMonthKey()}-01`);
  const [customEnd, setCustomEnd] = useState(getTodayISO());
  const [customExpCat, setCustomExpCat] = useState('all');
  const [customIncCat, setCustomIncCat] = useState('all');

  const catMap = useMemo(
    () => getCategoryNameMap(data.incomeCategories, data.expenseCategories),
    [data.incomeCategories, data.expenseCategories]
  );

  // Filter transactions based on active report tab
  const scopedTransactions = useMemo(() => {
    if (tab === 'daily') return data.transactions.filter((t) => t.date === selectedDay);
    if (tab === 'monthly') return data.transactions.filter((t) => t.date.startsWith(selectedMonth));
    if (tab === 'annual') return data.transactions.filter((t) => t.date.startsWith(selectedYear));
    return data.transactions.filter((t) => {
      if (customStart && t.date < customStart) return false;
      if (customEnd && t.date > customEnd) return false;
      if (t.type === 'expense' && customExpCat !== 'all' && t.categoryId !== customExpCat) {
        return false;
      }
      if (t.type === 'income' && customIncCat !== 'all' && t.categoryId !== customIncCat) {
        return false;
      }
      return true;
    });
  }, [
    data.transactions,
    tab,
    selectedDay,
    selectedMonth,
    selectedYear,
    customStart,
    customEnd,
    customExpCat,
    customIncCat,
  ]);

  const totalIncome = useMemo(() => calculateTotalIncome(scopedTransactions), [scopedTransactions]);
  const totalExpenses = useMemo(
    () => calculateTotalExpenses(scopedTransactions),
    [scopedTransactions]
  );
  const netSavings = totalIncome - totalExpenses;

  const categoryBreakdown = useMemo(() => {
    const totals = calculateCategoryTotals(scopedTransactions, 'expense');
    return Object.entries(totals)
      .map(([catId, amountMinor]) => ({
        catId,
        name: catMap[catId]?.name || 'Other',
        color: catMap[catId]?.color || '#64748b',
        amountMinor,
        value: fromMinorUnits(amountMinor),
      }))
      .sort((a, b) => b.amountMinor - a.amountMinor);
  }, [scopedTransactions, catMap]);

  // Monthly comparison
  const prevMonthKey = getPreviousMonthKey(selectedMonth);
  const prevMonthTx = useMemo(
    () => data.transactions.filter((t) => t.date.startsWith(prevMonthKey)),
    [data.transactions, prevMonthKey]
  );
  const prevMonthExpenses = calculateTotalExpenses(prevMonthTx);
  const selectedBudget = getBudgetForMonth(data.budgets, selectedMonth);
  const budgetEval = evaluateBudget(
    selectedBudget?.overallLimitMinor || 0,
    totalExpenses,
    warningThresholds
  );

  // Annual monthly series
  const annualMonthlySeries = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const m = String(idx + 1).padStart(2, '0');
      const key = `${selectedYear}-${m}`;
      const tx = data.transactions.filter((t) => t.date.startsWith(key));
      const inc = calculateTotalIncome(tx);
      const exp = calculateTotalExpenses(tx);
      return {
        month: new Date(Number(selectedYear), idx, 1).toLocaleDateString('en-US', {
          month: 'short',
        }),
        Income: fromMinorUnits(inc),
        Expenses: fromMinorUnits(exp),
        Savings: fromMinorUnits(inc - exp),
      };
    });
  }, [data.transactions, selectedYear]);

  const handleExportCSV = () => {
    const csv = buildTransactionsCSV(
      scopedTransactions,
      data.incomeCategories,
      data.expenseCategories,
      data.paymentMethods
    );
    const suffix =
      tab === 'daily'
        ? selectedDay
        : tab === 'monthly'
        ? selectedMonth
        : tab === 'annual'
        ? selectedYear
        : `${customStart}_to_${customEnd}`;
    downloadTextFile(`expense-report-${tab}-${suffix}.csv`, csv, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-6">
      {/* Report Type Tabs + Actions */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['daily', 'Daily Report'],
              ['monthly', 'Monthly Report'],
              ['annual', 'Annual Report'],
              ['custom', 'Custom Report'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                tab === id
                  ? 'bg-slate-900 text-white dark:bg-indigo-600'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
          >
            <Printer className="h-4 w-4" />
            Print Statement
          </button>
        </div>
      </div>

      {/* Filters per Tab */}
      <div className="no-print flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        {tab === 'daily' && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Select Date:</span>
            <input
              type="date"
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        )}
        {tab === 'monthly' && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Select Month:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        )}
        {tab === 'annual' && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Select Year:</span>
            <input
              type="number"
              min="2000"
              max="2100"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-28 rounded-xl border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        )}
        {tab === 'custom' && (
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <select
              value={customExpCat}
              onChange={(e) => setCustomExpCat(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="all">All Expense Categories</option>
              {data.expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={customIncCat}
              onChange={(e) => setCustomIncCat(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="all">All Income Sources</option>
              {data.incomeCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Print Header */}
      <div className="hidden print-only">
        <h2 className="text-xl font-bold">
          {data.settings.appName} — Financial Statement ({tab.toUpperCase()})
        </h2>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Total Income</p>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatCurrency(totalIncome, currency, customCurrencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Total Expenses</p>
          <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">
            {formatCurrency(totalExpenses, currency, customCurrencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Net Balance / Savings</p>
          <p
            className={`mt-1 text-xl font-bold ${
              netSavings >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(netSavings, currency, customCurrencySymbol)}
          </p>
        </div>
        {tab === 'monthly' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">
              Budget Utilization ({formatMonthLabel(selectedMonth)})
            </p>
            <p className="mt-1 text-xl font-bold">{budgetEval.utilizationPct}%</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Prev month spent: {formatCurrency(prevMonthExpenses, currency, customCurrencySymbol)}
            </p>
          </div>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-base font-semibold">
            {tab === 'annual'
              ? `Monthly Income vs Expenses (${selectedYear})`
              : 'Income vs Expenses'}
          </h3>
          <ResponsiveContainer width="100%" height={260}>
            {tab === 'annual' ? (
              <BarChart data={annualMonthlySeries}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : (
              <BarChart
                data={[
                  {
                    name: 'Summary',
                    Income: fromMinorUnits(totalIncome),
                    Expenses: fromMinorUnits(totalExpenses),
                    Savings: fromMinorUnits(Math.max(0, netSavings)),
                  },
                ]}
              >
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Savings" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-base font-semibold">Category-wise Expenditure</h3>
          {categoryBreakdown.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">
              No expense data in selected report scope.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={categoryBreakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                >
                  {categoryBreakdown.map((c) => (
                    <Cell key={c.catId} fill={c.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {tab === 'annual' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-base font-semibold">Monthly Savings Trend ({selectedYear})</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={annualMonthlySeries}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="Savings"
                stroke="#10b981"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Category Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-base font-semibold">Category Breakdown</h3>
        {categoryBreakdown.length === 0 ? (
          <p className="text-sm text-slate-500">No expenses recorded in this period.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {categoryBreakdown.map((item) => {
              const pct =
                totalExpenses > 0 ? ((item.amountMinor / totalExpenses) * 100).toFixed(1) : '0.0';
              return (
                <div key={item.catId} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-medium">{item.name}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-semibold">
                      {formatCurrency(item.amountMinor, currency, customCurrencySymbol)}
                    </span>
                    <span className="ml-2 text-xs text-slate-400">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
