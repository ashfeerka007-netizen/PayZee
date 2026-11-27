import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Copy,
  Edit2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useFinance } from '../context/FinanceContext';
import type { Transaction, TransactionType } from '../types/finance';
import {
  calculateCategoryTotals,
  calculateTotalExpenses,
  calculateTotalIncome,
  getCategoryNameMap,
  getPaymentMethodNameMap,
} from '../utils/calculations';
import { formatCurrency } from '../utils/currency';
import { formatDisplayDate, getCurrentMonthKey, getTodayISO } from '../utils/dates';

interface TransactionsModuleProps {
  mode: 'all' | 'income' | 'expense';
  onAdd: (type: TransactionType) => void;
  onEdit: (tx: Transaction) => void;
}

type ViewPeriod = 'all' | 'daily' | 'monthly' | 'annual' | 'custom';

export function TransactionsModule({ mode, onAdd, onEdit }: TransactionsModuleProps) {
  const { data, deleteTransaction, duplicateTransaction } = useFinance();
  const { currency, customCurrencySymbol, dateFormat } = data.settings;

  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<ViewPeriod>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);

  const catMap = useMemo(
    () => getCategoryNameMap(data.incomeCategories, data.expenseCategories),
    [data.incomeCategories, data.expenseCategories]
  );
  const pmMap = useMemo(
    () => getPaymentMethodNameMap(data.paymentMethods),
    [data.paymentMethods]
  );

  const today = getTodayISO();
  const currentMonth = getCurrentMonthKey();
  const currentYear = today.slice(0, 4);

  const baseTransactions = useMemo(() => {
    if (mode === 'all') return data.transactions;
    return data.transactions.filter((t) => t.type === mode);
  }, [data.transactions, mode]);

  // Summary metrics by day, month, year
  const periodSummaries = useMemo(() => {
    const dayTx = baseTransactions.filter((t) => t.date === today);
    const monthTx = baseTransactions.filter((t) => t.date.startsWith(currentMonth));
    const yearTx = baseTransactions.filter((t) => t.date.startsWith(currentYear));
    const sum = (list: Transaction[]) =>
      mode === 'income'
        ? calculateTotalIncome(list)
        : mode === 'expense'
        ? calculateTotalExpenses(list)
        : calculateTotalIncome(list) - calculateTotalExpenses(list);

    return {
      daily: sum(dayTx),
      monthly: sum(monthTx),
      annual: sum(yearTx),
    };
  }, [baseTransactions, today, currentMonth, currentYear, mode]);

  const incomeSourceBreakdown = useMemo(() => {
    if (mode !== 'income') return [];
    const totals = calculateCategoryTotals(baseTransactions, 'income');
    return Object.entries(totals)
      .map(([id, total]) => ({
        id,
        name: catMap[id]?.name || 'Other',
        color: catMap[id]?.color || '#10b981',
        total,
      }))
      .sort((a, b) => b.total - a.total);
  }, [mode, baseTransactions, catMap]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseTransactions
      .filter((t) => {
        if (period === 'daily' && t.date !== today) return false;
        if (period === 'monthly' && !t.date.startsWith(currentMonth)) return false;
        if (period === 'annual' && !t.date.startsWith(currentYear)) return false;
        if (period === 'custom') {
          if (startDate && t.date < startDate) return false;
          if (endDate && t.date > endDate) return false;
        }
        if (categoryFilter !== 'all' && t.categoryId !== categoryFilter) return false;
        if (paymentFilter !== 'all' && t.paymentMethodId !== paymentFilter) return false;
        if (q) {
          const catName = (catMap[t.categoryId]?.name || '').toLowerCase();
          const sub = (t.subcategoryName || '').toLowerCase();
          const desc = t.description.toLowerCase();
          const notes = (t.notes || '').toLowerCase();
          if (!desc.includes(q) && !notes.includes(q) && !catName.includes(q) && !sub.includes(q)) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        const cmp =
          sortBy === 'date'
            ? a.date.localeCompare(b.date)
            : a.amountMinor - b.amountMinor;
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [
    baseTransactions,
    period,
    today,
    currentMonth,
    currentYear,
    startDate,
    endDate,
    categoryFilter,
    paymentFilter,
    search,
    sortBy,
    sortDir,
    catMap,
  ]);

  const availableCategories = useMemo(() => {
    if (mode === 'income') return data.incomeCategories;
    if (mode === 'expense') return data.expenseCategories;
    return [...data.expenseCategories, ...data.incomeCategories];
  }, [mode, data.incomeCategories, data.expenseCategories]);

  const toggleSort = (field: 'date' | 'amount') => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary Cards */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500">
              {mode === 'all' ? 'Today Net' : `Today ${mode === 'income' ? 'Income' : 'Expenses'}`}
            </p>
            <p className="mt-1 text-lg font-bold">
              {formatCurrency(periodSummaries.daily, currency, customCurrencySymbol)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500">
              {mode === 'all' ? 'This Month Net' : `This Month ${mode === 'income' ? 'Income' : 'Expenses'}`}
            </p>
            <p className="mt-1 text-lg font-bold">
              {formatCurrency(periodSummaries.monthly, currency, customCurrencySymbol)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500">
              {mode === 'all' ? 'This Year Net' : `This Year ${mode === 'income' ? 'Income' : 'Expenses'}`}
            </p>
            <p className="mt-1 text-lg font-bold">
              {formatCurrency(periodSummaries.annual, currency, customCurrencySymbol)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onAdd(mode === 'income' ? 'income' : 'expense')}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Add {mode === 'income' ? 'Income' : mode === 'expense' ? 'Expense' : 'Transaction'}
        </button>
      </div>

      {/* Income Source Breakdown */}
      {mode === 'income' && incomeSourceBreakdown.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-semibold">Income by Source (All Time)</h3>
          <div className="flex flex-wrap gap-2">
            {incomeSourceBreakdown.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-800/60"
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="font-medium">{item.name}:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(item.total, currency, customCurrencySymbol)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search description, category, notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">All Categories</option>
            {availableCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">All Payment Methods</option>
            {data.paymentMethods.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'All Time'],
                ['daily', 'Daily (Today)'],
                ['monthly', 'Monthly'],
                ['annual', 'Annual'],
                ['custom', 'Custom Date'],
              ] as const
            ).map(([p, label]) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                  period === p
                    ? 'bg-slate-900 text-white dark:bg-indigo-600'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
            {period === 'custom' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => toggleSort('date')}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium ${
                sortBy === 'date'
                  ? 'border-slate-900 text-slate-900 dark:border-indigo-500 dark:text-indigo-400'
                  : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              Date ({sortBy === 'date' ? sortDir : 'desc'})
            </button>
            <button
              type="button"
              onClick={() => toggleSort('amount')}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium ${
                sortBy === 'amount'
                  ? 'border-slate-900 text-slate-900 dark:border-indigo-500 dark:text-indigo-400'
                  : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              Amount ({sortBy === 'amount' ? sortDir : 'desc'})
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {filteredTransactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No matching transactions found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTransactions.map((tx) => {
                  const cat = catMap[tx.categoryId];
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
                        {formatDisplayDate(tx.date, dateFormat)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {tx.description}
                        </p>
                        {tx.notes && (
                          <p className="max-w-xs truncate text-xs text-slate-500">{tx.notes}</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: cat?.color || '#64748b' }}
                          />
                          {cat?.name || 'Other'}
                          {tx.subcategoryName ? ` / ${tx.subcategoryName}` : ''}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {pmMap[tx.paymentMethodId] || 'Other'}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCurrency(tx.amountMinor, currency, customCurrencySymbol)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(tx)}
                            title="Edit"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateTransaction(tx.id)}
                            title="Duplicate"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTx(tx)}
                            title="Delete"
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deletingTx)}
        title="Delete Transaction"
        description={`Are you sure you want to delete "${deletingTx?.description}"? This action cannot be undone.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeletingTx(null)}
        onConfirm={() => {
          if (deletingTx) {
            deleteTransaction(deletingTx.id);
            setDeletingTx(null);
          }
        }}
      />
    </div>
  );
}
