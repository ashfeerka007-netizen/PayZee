import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { Transaction, TransactionType } from '../types/finance';
import { fromMinorUnits, toMinorUnits } from '../utils/currency';
import { getTodayISO } from '../utils/dates';

interface TransactionModalProps {
  open: boolean;
  initialType: TransactionType;
  editingTransaction?: Transaction | null;
  onClose: () => void;
}

export function TransactionModal({
  open,
  initialType,
  editingTransaction,
  onClose,
}: TransactionModalProps) {
  const { data, addTransaction, updateTransaction } = useFinance();

  const [type, setType] = useState<TransactionType>(initialType);
  const [date, setDate] = useState(getTodayISO());
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryName, setSubcategoryName] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [bankAccountId, setBankAccountId] = useState('');
  const [creditCardId, setCreditCardId] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const activeIncomeCats = data.incomeCategories.filter((c) => c.isActive);
  const activeExpenseCats = data.expenseCategories.filter((c) => c.isActive);
  const activePaymentMethods = data.paymentMethods.filter((m) => m.isActive);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTransaction) {
      setType(editingTransaction.type);
      setDate(editingTransaction.date);
      setAmount(fromMinorUnits(editingTransaction.amountMinor).toString());
      setCategoryId(editingTransaction.categoryId);
      setSubcategoryName(editingTransaction.subcategoryName || '');
      setPaymentMethodId(editingTransaction.paymentMethodId);
      setBankAccountId(editingTransaction.bankAccountId || '');
      setCreditCardId(editingTransaction.creditCardId || '');
      setDescription(editingTransaction.description);
      setNotes(editingTransaction.notes || '');
    } else {
      setType(initialType);
      setDate(getTodayISO());
      setAmount('');
      const defaultCat =
        initialType === 'income' ? activeIncomeCats[0]?.id || '' : activeExpenseCats[0]?.id || '';
      setCategoryId(defaultCat);
      setSubcategoryName('');
      setPaymentMethodId(activePaymentMethods[0]?.id || '');
      setBankAccountId('');
      setCreditCardId('');
      setDescription('');
      setNotes('');
    }
  }, [open, editingTransaction, initialType]);

  // Keep category valid when switching type
  useEffect(() => {
    if (!open || editingTransaction) return;
    const list = type === 'income' ? activeIncomeCats : activeExpenseCats;
    if (!list.some((c) => c.id === categoryId)) {
      setCategoryId(list[0]?.id || '');
      setSubcategoryName('');
    }
  }, [type, open, editingTransaction]);

  if (!open) return null;

  const selectedExpenseCat = data.expenseCategories.find((c) => c.id === categoryId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const minor = toMinorUnits(amount);
    if (!date) {
      setError('Please select a date.');
      return;
    }
    if (minor <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }
    if (!paymentMethodId) {
      setError('Please select a payment method.');
      return;
    }
    if (!description.trim()) {
      setError('Please enter a description.');
      return;
    }

    const payload = {
      type,
      date,
      amountMinor: minor,
      categoryId,
      subcategoryName: type === 'expense' && subcategoryName ? subcategoryName : undefined,
      paymentMethodId,
      bankAccountId: bankAccountId || undefined,
      creditCardId: type === 'expense' && creditCardId ? creditCardId : undefined,
      description: description.trim(),
      notes: notes.trim() || undefined,
    };

    if (editingTransaction) {
      updateTransaction(editingTransaction.id, payload);
    } else {
      addTransaction(payload);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {editingTransaction ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`rounded-lg py-2 text-sm font-semibold capitalize transition ${
                  type === t
                    ? t === 'income'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Date *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Amount ({data.settings.currency}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                {type === 'income' ? 'Income Source *' : 'Expense Category *'}
              </label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryName('');
                }}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:focus:border-indigo-500"
              >
                {(type === 'income' ? activeIncomeCats : activeExpenseCats).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {type === 'expense' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Subcategory
                </label>
                <select
                  value={subcategoryName}
                  onChange={(e) => setSubcategoryName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:focus:border-indigo-500"
                >
                  <option value="">General / None</option>
                  {(selectedExpenseCat?.subcategories || []).map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={type === 'income' ? '' : 'sm:col-span-2'}>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Payment Method *
              </label>
              <select
                value={paymentMethodId}
                onChange={(e) => setPaymentMethodId(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:focus:border-indigo-500"
              >
                {activePaymentMethods.map((pm) => (
                  <option key={pm.id} value={pm.id}>
                    {pm.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(data.bankAccounts.some((a) => a.isActive) ||
            (type === 'expense' && data.creditCards.some((c) => c.isActive))) && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {data.bankAccounts.some((a) => a.isActive) && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Bank Account (Optional)
                  </label>
                  <select
                    value={bankAccountId}
                    onChange={(e) => setBankAccountId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:focus:border-indigo-500"
                  >
                    <option value="">None</option>
                    {data.bankAccounts
                      .filter((a) => a.isActive)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.nickname} ({a.bankName})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {type === 'expense' && data.creditCards.some((c) => c.isActive) && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Credit Card (Optional)
                  </label>
                  <select
                    value={creditCardId}
                    onChange={(e) => setCreditCardId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:focus:border-indigo-500"
                  >
                    <option value="">None</option>
                    {data.creditCards
                      .filter((c) => c.isActive)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nickname} (••{c.lastFourDigits})
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Description *
            </label>
            <input
              type="text"
              placeholder={type === 'income' ? 'e.g., Monthly Salary' : 'e.g., Supermarket Groceries'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Additional details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
            >
              {editingTransaction ? 'Save Changes' : `Add ${type === 'income' ? 'Income' : 'Expense'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
