import React, { useState } from 'react';
import { Edit2, Plus, Power, Trash2, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { ExpenseCategory, IncomeCategory } from '../types/finance';

const COLOR_SWATCHES = [
  '#3b82f6',
  '#10b981',
  '#f97316',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#eab308',
  '#ef4444',
  '#64748b',
];

const ICON_OPTIONS = [
  'Home',
  'Utensils',
  'Car',
  'User',
  'Landmark',
  'Users',
  'Package',
  'Briefcase',
  'Laptop',
  'Heart',
  'ShoppingBag',
  'GraduationCap',
];

export function CategoriesModule() {
  const {
    data,
    addExpenseCategory,
    updateExpenseCategory,
    deleteExpenseCategory,
    addIncomeCategory,
    updateIncomeCategory,
    deleteIncomeCategory,
    notify,
  } = useFinance();

  const [tab, setTab] = useState<'expense' | 'income'>('expense');
  const [editingExpense, setEditingExpense] = useState<ExpenseCategory | null>(null);
  const [editingIncome, setEditingIncome] = useState<IncomeCategory | null>(null);

  // Expense form state
  const [expName, setExpName] = useState('');
  const [expColor, setExpColor] = useState(COLOR_SWATCHES[0]);
  const [expIcon, setExpIcon] = useState(ICON_OPTIONS[0]);
  const [expSubs, setExpSubs] = useState('');

  // Income form state
  const [incName, setIncName] = useState('');
  const [incColor, setIncColor] = useState(COLOR_SWATCHES[1]);
  const [incIcon, setIncIcon] = useState('Briefcase');

  // Reassignment modal state when deleting
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'expense' | 'income';
    id: string;
    name: string;
  } | null>(null);
  const [reassignToId, setReassignToId] = useState('');

  const resetExpenseForm = () => {
    setEditingExpense(null);
    setExpName('');
    setExpColor(COLOR_SWATCHES[0]);
    setExpIcon(ICON_OPTIONS[0]);
    setExpSubs('');
  };

  const resetIncomeForm = () => {
    setEditingIncome(null);
    setIncName('');
    setIncColor(COLOR_SWATCHES[1]);
    setIncIcon('Briefcase');
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expName.trim()) {
      notify('Category name is required.', 'error');
      return;
    }
    const subcategories = expSubs
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingExpense) {
      updateExpenseCategory(editingExpense.id, {
        name: expName.trim(),
        color: expColor,
        icon: expIcon,
        subcategories,
      });
    } else {
      addExpenseCategory({
        name: expName.trim(),
        color: expColor,
        icon: expIcon,
        subcategories,
        isActive: true,
      });
    }
    resetExpenseForm();
  };

  const handleSaveIncome = (e: React.FormEvent) => {
    e.preventDefault();
    if (!incName.trim()) {
      notify('Income head name is required.', 'error');
      return;
    }
    if (editingIncome) {
      updateIncomeCategory(editingIncome.id, {
        name: incName.trim(),
        color: incColor,
        icon: incIcon,
      });
    } else {
      addIncomeCategory({
        name: incName.trim(),
        color: incColor,
        icon: incIcon,
        isActive: true,
      });
    }
    resetIncomeForm();
  };

  const openDeleteDialog = (kind: 'expense' | 'income', id: string, name: string) => {
    const candidates =
      kind === 'expense'
        ? data.expenseCategories.filter((c) => c.id !== id)
        : data.incomeCategories.filter((c) => c.id !== id);

    if (candidates.length === 0) {
      notify('At least one category must remain.', 'error');
      return;
    }
    setReassignToId(candidates[0].id);
    setDeleteTarget({ kind, id, name });
  };

  const confirmDelete = () => {
    if (!deleteTarget || !reassignToId) return;
    if (deleteTarget.kind === 'expense') {
      deleteExpenseCategory(deleteTarget.id, reassignToId);
    } else {
      deleteIncomeCategory(deleteTarget.id, reassignToId);
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('expense')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold ${
            tab === 'expense'
              ? 'bg-slate-900 text-white dark:bg-indigo-600'
              : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          Expense Categories ({data.expenseCategories.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('income')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold ${
            tab === 'income'
              ? 'bg-slate-900 text-white dark:bg-indigo-600'
              : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          Income Heads ({data.incomeCategories.length})
        </button>
      </div>

      {tab === 'expense' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSaveExpense}
            className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-base font-semibold">
              {editingExpense ? 'Edit Expense Category' : 'Add Expense Category'}
            </h3>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Category Name *</label>
              <input
                type="text"
                value={expName}
                onChange={(e) => setExpName(e.target.value)}
                placeholder="e.g., Subscriptions"
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Subcategories (comma-separated)
              </label>
              <input
                type="text"
                value={expSubs}
                onChange={(e) => setExpSubs(e.target.value)}
                placeholder="e.g., Streaming, Cloud, Music"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Icon</label>
              <select
                value={expIcon}
                onChange={(e) => setExpIcon(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {ICON_OPTIONS.map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-500">Color</label>
              <div className="flex flex-wrap gap-2">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setExpColor(c)}
                    className={`h-7 w-7 rounded-full border-2 ${
                      expColor === c ? 'border-slate-900 dark:border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
              >
                <Plus className="h-4 w-4" />
                {editingExpense ? 'Update' : 'Add Category'}
              </button>
              {editingExpense && (
                <button
                  type="button"
                  onClick={resetExpenseForm}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {data.expenseCategories.map((cat) => (
              <div
                key={cat.id}
                className={`rounded-2xl border bg-white p-4 dark:bg-slate-900 ${
                  cat.isActive
                    ? 'border-slate-200 dark:border-slate-800'
                    : 'border-slate-200/60 opacity-60 dark:border-slate-800/60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <h4 className="font-semibold text-slate-900 dark:text-white">{cat.name}</h4>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800">
                        {cat.icon}
                      </span>
                      {!cat.isActive && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                          Inactive
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {cat.subcategories.length === 0 ? (
                        <span className="text-xs text-slate-400">No subcategories</span>
                      ) : (
                        cat.subcategories.map((sub) => (
                          <span
                            key={sub}
                            className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {sub}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateExpenseCategory(cat.id, { isActive: !cat.isActive })
                      }
                      title={cat.isActive ? 'Deactivate' : 'Activate'}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Power className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingExpense(cat);
                        setExpName(cat.name);
                        setExpColor(cat.color);
                        setExpIcon(cat.icon);
                        setExpSubs(cat.subcategories.join(', '));
                      }}
                      title="Edit"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeleteDialog('expense', cat.id, cat.name)}
                      title="Delete"
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSaveIncome}
            className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-base font-semibold">
              {editingIncome ? 'Edit Income Head' : 'Add Income Head'}
            </h3>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Name *</label>
              <input
                type="text"
                value={incName}
                onChange={(e) => setIncName(e.target.value)}
                placeholder="e.g., Dividends"
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-500">Color</label>
              <div className="flex flex-wrap gap-2">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setIncColor(c)}
                    className={`h-7 w-7 rounded-full border-2 ${
                      incColor === c ? 'border-slate-900 dark:border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
              >
                <Plus className="h-4 w-4" />
                {editingIncome ? 'Update' : 'Add Income Head'}
              </button>
              {editingIncome && (
                <button
                  type="button"
                  onClick={resetIncomeForm}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {data.incomeCategories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-2.5">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: cat.color }} />
                  <span className="font-semibold">{cat.name}</span>
                  {!cat.isActive && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                      Inactive
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateIncomeCategory(cat.id, { isActive: !cat.isActive })}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Power className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingIncome(cat);
                      setIncName(cat.name);
                      setIncColor(cat.color);
                      setIncIcon(cat.icon);
                    }}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openDeleteDialog('income', cat.id, cat.name)}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reassign & Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Delete & Reassign Category</h3>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Historical transactions in <strong>{deleteTarget.name}</strong> will be preserved and
              reassigned to:
            </p>
            <select
              value={reassignToId}
              onChange={(e) => setReassignToId(e.target.value)}
              className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {(deleteTarget.kind === 'expense'
                ? data.expenseCategories
                : data.incomeCategories
              )
                .filter((c) => c.id !== deleteTarget.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Reassign & Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
