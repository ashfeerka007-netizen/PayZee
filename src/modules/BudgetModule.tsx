import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Save } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFinance } from '../context/FinanceContext';
import {
  calculateCategoryTotals,
  calculateMonthlySpending,
  evaluateBudget,
  getBudgetForMonth,
} from '../utils/calculations';
import { formatCurrency, fromMinorUnits, toMinorUnits } from '../utils/currency';
import { formatMonthLabel, getCurrentMonthKey, getPreviousMonthKey } from '../utils/dates';

export function BudgetModule() {
  const { data, upsertBudget, copyPreviousMonthBudget } = useFinance();
  const { currency, customCurrencySymbol, warningThresholds } = data.settings;

  const [monthKey, setMonthKey] = useState(getCurrentMonthKey());
  const prevMonthKey = getPreviousMonthKey(monthKey);

  const existingBudget = getBudgetForMonth(data.budgets, monthKey);
  const [overallInput, setOverallInput] = useState('');
  const [catInputs, setCatInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    if (existingBudget) {
      setOverallInput(
        existingBudget.overallLimitMinor > 0
          ? fromMinorUnits(existingBudget.overallLimitMinor).toString()
          : ''
      );
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(existingBudget.categoryLimitsMinor)) {
        next[k] = v > 0 ? fromMinorUnits(v).toString() : '';
      }
      setCatInputs(next);
    } else {
      setOverallInput('');
      setCatInputs({});
    }
  }, [existingBudget, monthKey]);

  const monthExpenses = useMemo(
    () => data.transactions.filter((t) => t.type === 'expense' && t.date.startsWith(monthKey)),
    [data.transactions, monthKey]
  );

  const spentTotalMinor = useMemo(
    () => calculateMonthlySpending(data.transactions, monthKey),
    [data.transactions, monthKey]
  );
  const prevSpentTotalMinor = useMemo(
    () => calculateMonthlySpending(data.transactions, prevMonthKey),
    [data.transactions, prevMonthKey]
  );

  const catTotals = useMemo(
    () => calculateCategoryTotals(monthExpenses, 'expense'),
    [monthExpenses]
  );

  const overallSummary = evaluateBudget(
    existingBudget?.overallLimitMinor || 0,
    spentTotalMinor,
    warningThresholds
  );

  const categoryRows = useMemo(() => {
    return data.expenseCategories
      .filter((c) => c.isActive)
      .map((cat) => {
        const limitMinor = existingBudget?.categoryLimitsMinor[cat.id] || 0;
        const spentMinor = catTotals[cat.id] || 0;
        const summary = evaluateBudget(limitMinor, spentMinor, warningThresholds);
        return {
          cat,
          ...summary,
        };
      });
  }, [data.expenseCategories, existingBudget, catTotals, warningThresholds]);

  const overBudgetCategories = categoryRows.filter((r) => r.status === 'exceeded');

  const chartData = categoryRows
    .filter((r) => r.limitMinor > 0 || r.spentMinor > 0)
    .map((r) => ({
      name: r.cat.name,
      Budget: fromMinorUnits(r.limitMinor),
      Actual: fromMinorUnits(r.spentMinor),
    }));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const overallMinor = toMinorUnits(overallInput || '0');
    const categoryLimitsMinor: Record<string, number> = {};
    for (const [catId, val] of Object.entries(catInputs)) {
      const m = toMinorUnits(val || '0');
      if (m > 0) categoryLimitsMinor[catId] = m;
    }
    upsertBudget(monthKey, overallMinor, categoryLimitsMinor);
  };

  const statusColor = (status: string) => {
    if (status === 'exceeded') return 'bg-rose-600';
    if (status === 'near-limit') return 'bg-orange-500';
    if (status === 'warning') return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  const statusBadge = (status: string) => {
    if (status === 'exceeded')
      return 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300';
    if (status === 'near-limit')
      return 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300';
    if (status === 'warning')
      return 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300';
    return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300';
  };

  return (
    <div className="space-y-6">
      {/* Month selector & Copy button */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Budget Month:
          </label>
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <button
          type="button"
          onClick={() => copyPreviousMonthBudget(monthKey, prevMonthKey)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Copy className="h-4 w-4" />
          Copy {formatMonthLabel(prevMonthKey)} Budget
        </button>
      </div>

      {/* Overall Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Monthly Budget</p>
          <p className="mt-1 text-xl font-bold">
            {formatCurrency(overallSummary.limitMinor, currency, customCurrencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Current Expenses</p>
          <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">
            {formatCurrency(overallSummary.spentMinor, currency, customCurrencySymbol)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Prev month: {formatCurrency(prevSpentTotalMinor, currency, customCurrencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">
            {overallSummary.overspentMinor > 0 ? 'Overspending' : 'Remaining Budget'}
          </p>
          <p
            className={`mt-1 text-xl font-bold ${
              overallSummary.overspentMinor > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {formatCurrency(
              overallSummary.overspentMinor > 0
                ? overallSummary.overspentMinor
                : overallSummary.remainingMinor,
              currency,
              customCurrencySymbol
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Utilization</p>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${statusBadge(
                overallSummary.status
              )}`}
            >
              {overallSummary.status.replace('-', ' ')}
            </span>
          </div>
          <p className="mt-1 text-xl font-bold">{overallSummary.utilizationPct}%</p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${statusColor(overallSummary.status)}`}
              style={{ width: `${Math.min(100, overallSummary.utilizationPct)}%` }}
            />
          </div>
        </div>
      </div>

      {overBudgetCategories.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          <strong>Over-Budget Categories:</strong>{' '}
          {overBudgetCategories.map((c) => `${c.cat.name} (${c.utilizationPct}%)`).join(', ')}
        </div>
      )}

      {/* Budget Editor + Performance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="text-base font-semibold">
            Configure Budget ({formatMonthLabel(monthKey)})
          </h3>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Overall Monthly Budget ({currency})
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={overallInput}
              onChange={(e) => setOverallInput(e.target.value)}
              placeholder="e.g., 30000"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="space-y-2.5 pt-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Category Budgets
            </p>
            {data.expenseCategories
              .filter((c) => c.isActive)
              .map((cat) => (
                <div key={cat.id} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="text-sm">{cat.name}</span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={catInputs[cat.id] || ''}
                    onChange={(e) =>
                      setCatInputs((prev) => ({ ...prev, [cat.id]: e.target.value }))
                    }
                    className="w-36 rounded-xl border border-slate-200 px-3 py-1.5 text-right text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              ))}
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
          >
            <Save className="h-4 w-4" />
            Save Monthly Budget
          </button>
        </form>

        <div className="space-y-6">
          {/* Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-4 text-base font-semibold">Budget vs Actual Spending</h3>
            {chartData.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-400">
                Set category budgets or record expenses to compare.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="Budget" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Actual" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Category Progress List */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-semibold">Category Performance</h3>
            {categoryRows.map((row) => (
              <div key={row.cat.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{row.cat.name}</span>
                  <span className="text-slate-500">
                    {formatCurrency(row.spentMinor, currency, customCurrencySymbol)} /{' '}
                    {formatCurrency(row.limitMinor, currency, customCurrencySymbol)} (
                    {row.utilizationPct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full ${statusColor(row.status)}`}
                    style={{ width: `${Math.min(100, row.utilizationPct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
