import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Power } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { PaymentMethod } from '../types/finance';
import { calculatePaymentMethodTotals } from '../utils/calculations';
import { formatCurrency } from '../utils/currency';

export function PaymentMethodsModule() {
  const { data, addPaymentMethod, updatePaymentMethod, notify } = useFinance();
  const { currency, customCurrencySymbol } = data.settings;

  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [name, setName] = useState('');

  const spendingTotals = useMemo(
    () => calculatePaymentMethodTotals(data.transactions, 'expense'),
    [data.transactions]
  );

  const totalExpenseAll = Object.values(spendingTotals).reduce((a, b) => a + b, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      notify('Payment method name is required.', 'error');
      return;
    }
    if (editing) {
      updatePaymentMethod(editing.id, { name: name.trim() });
      setEditing(null);
    } else {
      addPaymentMethod({ name: name.trim(), icon: 'Wallet', isActive: true });
    }
    setName('');
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <form
        onSubmit={handleSubmit}
        className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 className="text-base font-semibold">
          {editing ? 'Edit Payment Method' : 'Add Payment Method'}
        </h3>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Method Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Wallet / RuPay"
            required
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
          >
            <Plus className="h-4 w-4" />
            {editing ? 'Update' : 'Add Method'}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setName('');
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="space-y-3 lg:col-span-2">
        {data.paymentMethods.map((pm) => {
          const spent = spendingTotals[pm.id] || 0;
          const pct = totalExpenseAll > 0 ? Math.round((spent / totalExpenseAll) * 100) : 0;

          return (
            <div
              key={pm.id}
              className={`rounded-2xl border bg-white p-4 dark:bg-slate-900 ${
                pm.isActive
                  ? 'border-slate-200 dark:border-slate-800'
                  : 'border-slate-200/60 opacity-60 dark:border-slate-800/60'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold">{pm.name}</h4>
                    {!pm.isActive && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                        Inactive
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Total Expenses: {formatCurrency(spent, currency, customCurrencySymbol)} ({pct}%)
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updatePaymentMethod(pm.id, { isActive: !pm.isActive })}
                    title={pm.isActive ? 'Deactivate' : 'Activate'}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Power className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(pm);
                      setName(pm.name);
                    }}
                    title="Edit"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-indigo-500 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
