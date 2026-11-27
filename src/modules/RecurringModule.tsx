import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Edit2,
  Info,
  Pause,
  Play,
  Plus,
  XCircle,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { RecurringExpense, RecurringFrequency } from '../types/finance';
import {
  evaluateRecurringSchedules,
  getCategoryNameMap,
  getPaymentMethodNameMap,
} from '../utils/calculations';
import { formatCurrency, fromMinorUnits, toMinorUnits } from '../utils/currency';
import { formatDisplayDate, getTodayISO } from '../utils/dates';

export function RecurringModule() {
  const {
    data,
    addRecurringExpense,
    updateRecurringExpense,
    markRecurringPaid,
    updateSettings,
    notify,
  } = useFinance();
  const { currency, customCurrencySymbol, dateFormat, notificationsEnabled } = data.settings;

  const activeExpenseCats = data.expenseCategories.filter((c) => c.isActive);
  const activePaymentMethods = data.paymentMethods.filter((m) => m.isActive);

  const [editing, setEditing] = useState<RecurringExpense | null>(null);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(activeExpenseCats[0]?.id || '');
  const [subcategoryName, setSubcategoryName] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState(activePaymentMethods[0]?.id || '');
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [customIntervalDays, setCustomIntervalDays] = useState('30');
  const [reminderLeadDays, setReminderLeadDays] = useState('3');
  const [notes, setNotes] = useState('');

  const catMap = useMemo(
    () => getCategoryNameMap(data.incomeCategories, data.expenseCategories),
    [data.incomeCategories, data.expenseCategories]
  );
  const pmMap = useMemo(
    () => getPaymentMethodNameMap(data.paymentMethods),
    [data.paymentMethods]
  );

  const activeAlerts = useMemo(
    () => evaluateRecurringSchedules(data.recurringExpenses),
    [data.recurringExpenses]
  );
  const overdueItems = activeAlerts.filter((a) => a.isOverdue);
  const upcomingItems = activeAlerts.filter((a) => !a.isOverdue);

  const selectedCat = data.expenseCategories.find((c) => c.id === categoryId);

  const resetForm = () => {
    setEditing(null);
    setName('');
    setCategoryId(activeExpenseCats[0]?.id || '');
    setSubcategoryName('');
    setAmount('');
    setPaymentMethodId(activePaymentMethods[0]?.id || '');
    setDueDate(getTodayISO());
    setFrequency('monthly');
    setCustomIntervalDays('30');
    setReminderLeadDays('3');
    setNotes('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const minor = toMinorUnits(amount);
    if (!name.trim() || minor <= 0 || !dueDate) {
      notify('Please fill in expense name, valid amount, and due date.', 'error');
      return;
    }

    const payload = {
      name: name.trim(),
      categoryId,
      subcategoryName: subcategoryName || undefined,
      amountMinor: minor,
      paymentMethodId,
      dueDate,
      frequency,
      customIntervalDays:
        frequency === 'custom' ? Math.max(1, parseInt(customIntervalDays, 10) || 30) : undefined,
      reminderLeadDays: Math.max(0, parseInt(reminderLeadDays, 10) || 0),
      status: editing ? editing.status : ('active' as const),
      notes: notes.trim() || undefined,
    };

    if (editing) {
      updateRecurringExpense(editing.id, payload);
    } else {
      addRecurringExpense(payload);
    }
    resetForm();
  };

  const requestNotificationPermission = async () => {
    if (typeof Notification === 'undefined') {
      notify('Browser Notification API is not supported in this browser.', 'warning');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      updateSettings({ notificationsEnabled: true });
    } else {
      updateSettings({ notificationsEnabled: false });
      notify('Notification permission was not granted.', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      {/* Static Hosting Notification Info */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-500" />
          <div className="text-xs text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">
              Browser Reminder Limitations (Static GitHub Pages)
            </p>
            <p className="mt-0.5">
              Because this app runs 100% in your browser without a backend push server, browser
              notifications are checked and triggered when the application is opened or becomes
              active—they will not fire while the browser is completely closed.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={
            notificationsEnabled
              ? () => updateSettings({ notificationsEnabled: false })
              : requestNotificationPermission
          }
          className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold ${
            notificationsEnabled
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
              : 'bg-slate-900 text-white dark:bg-indigo-600'
          }`}
        >
          <Bell className="h-4 w-4" />
          {notificationsEnabled ? 'Browser Alerts Enabled' : 'Enable Browser Alerts'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="h-fit space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="text-base font-semibold">
            {editing ? 'Edit Recurring Expense' : 'Schedule Recurring Expense'}
          </h3>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Expense Name *</label>
            <input
              type="text"
              placeholder="e.g., House Rent"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Amount *</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Due Date *</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Category</label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryName('');
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {activeExpenseCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Subcategory</label>
              <select
                value={subcategoryName}
                onChange={(e) => setSubcategoryName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">General</option>
                {(selectedCat?.subcategories || []).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Frequency</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="half-yearly">Half-yearly</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom Interval</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Payment Method
              </label>
              <select
                value={paymentMethodId}
                onChange={(e) => setPaymentMethodId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {activePaymentMethods.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {frequency === 'custom' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Custom Interval (Days)
              </label>
              <input
                type="number"
                min="1"
                value={customIntervalDays}
                onChange={(e) => setCustomIntervalDays(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Reminder Lead Time (Days before due date)
            </label>
            <div className="flex gap-2">
              <select
                value={['0', '1', '3', '7'].includes(reminderLeadDays) ? reminderLeadDays : 'custom'}
                onChange={(e) => {
                  if (e.target.value !== 'custom') setReminderLeadDays(e.target.value);
                }}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="0">On due date</option>
                <option value="1">1 day before</option>
                <option value="3">3 days before</option>
                <option value="7">7 days before</option>
                <option value="custom">Custom days</option>
              </select>
              <input
                type="number"
                min="0"
                value={reminderLeadDays}
                onChange={(e) => setReminderLeadDays(e.target.value)}
                className="w-20 rounded-xl border border-slate-200 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Notes</label>
            <input
              type="text"
              placeholder="Optional notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
            >
              <Plus className="h-4 w-4" />
              {editing ? 'Update Schedule' : 'Add Recurring'}
            </button>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Lists */}
        <div className="space-y-6 lg:col-span-2">
          {overdueItems.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Overdue Payments ({overdueItems.length})
              </h3>
              {overdueItems.map(({ recurring, daysUntilDue }) => (
                <RecurringCard
                  key={recurring.id}
                  recurring={recurring}
                  badge={`Overdue by ${Math.abs(daysUntilDue)} day(s)`}
                  badgeClass="bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                  categoryName={catMap[recurring.categoryId]?.name || 'Expense'}
                  paymentName={pmMap[recurring.paymentMethodId] || 'Other'}
                  amountText={formatCurrency(recurring.amountMinor, currency, customCurrencySymbol)}
                  dueDateText={formatDisplayDate(recurring.dueDate, dateFormat)}
                  onMarkPaid={() => markRecurringPaid(recurring.id)}
                  onPauseResume={() =>
                    updateRecurringExpense(recurring.id, { status: 'paused' })
                  }
                  onCancel={() =>
                    updateRecurringExpense(recurring.id, { status: 'cancelled' })
                  }
                  onEdit={() => {
                    setEditing(recurring);
                    setName(recurring.name);
                    setCategoryId(recurring.categoryId);
                    setSubcategoryName(recurring.subcategoryName || '');
                    setAmount(fromMinorUnits(recurring.amountMinor).toString());
                    setPaymentMethodId(recurring.paymentMethodId);
                    setDueDate(recurring.dueDate);
                    setFrequency(recurring.frequency);
                    setCustomIntervalDays(String(recurring.customIntervalDays || 30));
                    setReminderLeadDays(String(recurring.reminderLeadDays));
                    setNotes(recurring.notes || '');
                  }}
                />
              ))}
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Upcoming & Active ({upcomingItems.length})
            </h3>
            {upcomingItems.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                No active upcoming recurring expenses.
              </div>
            ) : (
              upcomingItems.map(({ recurring, daysUntilDue }) => (
                <RecurringCard
                  key={recurring.id}
                  recurring={recurring}
                  badge={daysUntilDue === 0 ? 'Due Today' : `Due in ${daysUntilDue} day(s)`}
                  badgeClass={
                    daysUntilDue <= recurring.reminderLeadDays
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }
                  categoryName={catMap[recurring.categoryId]?.name || 'Expense'}
                  paymentName={pmMap[recurring.paymentMethodId] || 'Other'}
                  amountText={formatCurrency(recurring.amountMinor, currency, customCurrencySymbol)}
                  dueDateText={formatDisplayDate(recurring.dueDate, dateFormat)}
                  onMarkPaid={() => markRecurringPaid(recurring.id)}
                  onPauseResume={() =>
                    updateRecurringExpense(recurring.id, { status: 'paused' })
                  }
                  onCancel={() =>
                    updateRecurringExpense(recurring.id, { status: 'cancelled' })
                  }
                  onEdit={() => {
                    setEditing(recurring);
                    setName(recurring.name);
                    setCategoryId(recurring.categoryId);
                    setSubcategoryName(recurring.subcategoryName || '');
                    setAmount(fromMinorUnits(recurring.amountMinor).toString());
                    setPaymentMethodId(recurring.paymentMethodId);
                    setDueDate(recurring.dueDate);
                    setFrequency(recurring.frequency);
                    setCustomIntervalDays(String(recurring.customIntervalDays || 30));
                    setReminderLeadDays(String(recurring.reminderLeadDays));
                    setNotes(recurring.notes || '');
                  }}
                />
              ))
            )}
          </div>

          {data.recurringExpenses.some((r) => r.status !== 'active') && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Paused / Cancelled
              </h3>
              {data.recurringExpenses
                .filter((r) => r.status !== 'active')
                .map((recurring) => (
                  <RecurringCard
                    key={recurring.id}
                    recurring={recurring}
                    badge={recurring.status}
                    badgeClass="bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    categoryName={catMap[recurring.categoryId]?.name || 'Expense'}
                    paymentName={pmMap[recurring.paymentMethodId] || 'Other'}
                    amountText={formatCurrency(recurring.amountMinor, currency, customCurrencySymbol)}
                    dueDateText={formatDisplayDate(recurring.dueDate, dateFormat)}
                    onMarkPaid={() => markRecurringPaid(recurring.id)}
                    onPauseResume={() =>
                      updateRecurringExpense(recurring.id, { status: 'active' })
                    }
                    onCancel={() =>
                      updateRecurringExpense(recurring.id, { status: 'cancelled' })
                    }
                    onEdit={() => {
                      setEditing(recurring);
                      setName(recurring.name);
                      setCategoryId(recurring.categoryId);
                      setSubcategoryName(recurring.subcategoryName || '');
                      setAmount(fromMinorUnits(recurring.amountMinor).toString());
                      setPaymentMethodId(recurring.paymentMethodId);
                      setDueDate(recurring.dueDate);
                      setFrequency(recurring.frequency);
                      setCustomIntervalDays(String(recurring.customIntervalDays || 30));
                      setReminderLeadDays(String(recurring.reminderLeadDays));
                      setNotes(recurring.notes || '');
                    }}
                  />
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function RecurringCard({
  recurring,
  badge,
  badgeClass,
  categoryName,
  paymentName,
  amountText,
  dueDateText,
  onMarkPaid,
  onPauseResume,
  onCancel,
  onEdit,
}: {
  recurring: RecurringExpense;
  badge: string;
  badgeClass: string;
  categoryName: string;
  paymentName: string;
  amountText: string;
  dueDateText: string;
  onMarkPaid: () => void;
  onPauseResume: () => void;
  onCancel: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-semibold text-slate-900 dark:text-white">{recurring.name}</h4>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${badgeClass}`}>
            {badge}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {recurring.frequency}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {categoryName} • {paymentName} • Due {dueDateText}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-2 text-base font-bold">{amountText}</span>
        {recurring.status === 'active' && (
          <button
            type="button"
            onClick={onMarkPaid}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Mark Paid
          </button>
        )}
        <button
          type="button"
          onClick={onPauseResume}
          title={recurring.status === 'active' ? 'Pause' : 'Resume'}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {recurring.status === 'active' ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={onEdit}
          title="Edit"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Edit2 className="h-4 w-4" />
        </button>
        {recurring.status !== 'cancelled' && (
          <button
            type="button"
            onClick={onCancel}
            title="Cancel schedule"
            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
          >
            <XCircle className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
