import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CreditCard as CardIcon,
  Edit2,
  Plus,
  Power,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useFinance } from '../context/FinanceContext';
import type { CardNetwork, CreditCard } from '../types/finance';
import { formatCurrency, fromMinorUnits, toMinorUnits } from '../utils/currency';
import { formatDisplayDate, getTodayISO } from '../utils/dates';
import {
  calculateAvailableCredit,
  calculateCreditUtilization,
  evaluateCreditCardAlerts,
} from '../utils/financeModules';

const NETWORKS: CardNetwork[] = ['Visa', 'Mastercard', 'RuPay', 'Amex', 'Other'];

export function CreditCardsModule() {
  const {
    data,
    addCreditCard,
    updateCreditCard,
    deleteCreditCard,
    recordCreditCardActivity,
    notify,
  } = useFinance();
  const { currency, customCurrencySymbol, dateFormat } = data.settings;

  const [editing, setEditing] = useState<CreditCard | null>(null);
  const [deleting, setDeleting] = useState<CreditCard | null>(null);

  // Card form
  const [nickname, setNickname] = useState('');
  const [bankIssuer, setBankIssuer] = useState('');
  const [network, setNetwork] = useState<CardNetwork>('Visa');
  const [lastFour, setLastFour] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [outstanding, setOutstanding] = useState('0');
  const [billingDay, setBillingDay] = useState('15');
  const [statementDay, setStatementDay] = useState('18');
  const [paymentDueDate, setPaymentDueDate] = useState(getTodayISO());
  const [minDue, setMinDue] = useState('0');
  const [totalDue, setTotalDue] = useState('0');
  const [reminderLeadDays, setReminderLeadDays] = useState('3');
  const [notes, setNotes] = useState('');

  // Activity form
  const [actCardId, setActCardId] = useState('');
  const [actKind, setActKind] = useState<'purchase' | 'payment' | 'refund'>('purchase');
  const [actDate, setActDate] = useState(getTodayISO());
  const [actAmount, setActAmount] = useState('');
  const [actDesc, setActDesc] = useState('');
  const [actCategoryId, setActCategoryId] = useState(data.expenseCategories[0]?.id || 'exp-other');
  const [actBankId, setActBankId] = useState('');
  const [recordAsExpense, setRecordAsExpense] = useState(true);

  const activeCards = useMemo(
    () => data.creditCards.filter((c) => c.isActive),
    [data.creditCards]
  );

  const dashboardTotals = useMemo(() => {
    let limit = 0;
    let out = 0;
    let min = 0;
    for (const c of activeCards) {
      limit += c.creditLimitMinor;
      out += c.currentOutstandingMinor;
      min += c.minimumDueMinor;
    }
    return {
      limit,
      outstanding: out,
      available: Math.max(0, limit - out),
      minDue: min,
    };
  }, [activeCards]);

  const alerts = useMemo(() => evaluateCreditCardAlerts(data.creditCards), [data.creditCards]);

  const resetForm = () => {
    setEditing(null);
    setNickname('');
    setBankIssuer('');
    setNetwork('Visa');
    setLastFour('');
    setCreditLimit('');
    setOutstanding('0');
    setBillingDay('15');
    setStatementDay('18');
    setPaymentDueDate(getTodayISO());
    setMinDue('0');
    setTotalDue('0');
    setReminderLeadDays('3');
    setNotes('');
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    const limitMinor = toMinorUnits(creditLimit);
    if (!nickname.trim() || !bankIssuer.trim() || limitMinor <= 0) {
      notify('Card nickname, bank issuer, and valid credit limit are required.', 'error');
      return;
    }
    const payload = {
      nickname: nickname.trim(),
      bankIssuer: bankIssuer.trim(),
      network,
      lastFourDigits: lastFour.replace(/\D/g, '').slice(-4).padStart(4, '0'),
      creditLimitMinor: limitMinor,
      currentOutstandingMinor: toMinorUnits(outstanding || '0'),
      billingCycleDay: Math.min(31, Math.max(1, parseInt(billingDay, 10) || 15)),
      statementGenDay: Math.min(31, Math.max(1, parseInt(statementDay, 10) || 18)),
      paymentDueDate,
      minimumDueMinor: toMinorUnits(minDue || '0'),
      totalDueMinor: toMinorUnits(totalDue || '0'),
      reminderLeadDays: Math.max(0, parseInt(reminderLeadDays, 10) || 0),
      notes: notes.trim() || undefined,
      isActive: editing ? editing.isActive : true,
    };

    if (editing) updateCreditCard(editing.id, payload);
    else addCreditCard(payload);
    resetForm();
  };

  const handleRecordActivity = (e: React.FormEvent) => {
    e.preventDefault();
    const cardId = actCardId || data.creditCards[0]?.id;
    if (!cardId) {
      notify('Please register a credit card first.', 'error');
      return;
    }
    const minor = toMinorUnits(actAmount);
    if (minor <= 0 || !actDesc.trim()) {
      notify('Please enter a valid amount and description.', 'error');
      return;
    }
    recordCreditCardActivity({
      cardId,
      kind: actKind,
      date: actDate,
      amountMinor: minor,
      description: actDesc.trim(),
      categoryId: actKind === 'purchase' ? actCategoryId : undefined,
      bankAccountId: actKind === 'payment' && actBankId ? actBankId : undefined,
      recordAsExpense: actKind === 'purchase' ? recordAsExpense : false,
    });
    setActAmount('');
    setActDesc('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        <p>
          Only the <strong>last 4 digits</strong> are stored. Never enter full card numbers, CVV,
          PIN, or OTPs. Bill payments are treated as liability settlements so purchases are not
          double-counted as expenses.
        </p>
      </div>

      {/* Dashboard Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Total Credit Limit</p>
          <p className="mt-1 text-xl font-bold">
            {formatCurrency(dashboardTotals.limit, currency, customCurrencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Total Outstanding</p>
          <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">
            {formatCurrency(dashboardTotals.outstanding, currency, customCurrencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Total Available Credit</p>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatCurrency(dashboardTotals.available, currency, customCurrencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Total Minimum Due</p>
          <p className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400">
            {formatCurrency(dashboardTotals.minDue, currency, customCurrencySymbol)}
          </p>
        </div>
      </div>

      {/* Alerts */}
      {alerts.some((a) => a.isWithinReminderWindow || a.isHighUtilization) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/40">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Credit Card Alerts
          </div>
          <ul className="mt-2 space-y-1 text-xs text-amber-800 dark:text-amber-300">
            {alerts
              .filter((a) => a.isWithinReminderWindow || a.isHighUtilization)
              .map((a) => (
                <li key={a.card.id}>
                  <strong>
                    {a.card.nickname} (••{a.card.lastFourDigits})
                  </strong>
                  :{' '}
                  {a.isOverdue
                    ? `Payment OVERDUE by ${Math.abs(a.daysUntilDue)}d`
                    : a.isDueToday
                    ? 'Payment DUE TODAY'
                    : a.isWithinReminderWindow
                    ? `Payment due in ${a.daysUntilDue}d (${formatDisplayDate(
                        a.card.paymentDueDate,
                        dateFormat
                      )})`
                    : ''}{' '}
                  {a.isHighUtilization && `• High Utilization (${a.utilizationPct}%)`}
                </li>
              ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Register Card Form */}
        <form
          onSubmit={handleSaveCard}
          className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="text-base font-semibold">
            {editing ? 'Edit Credit Card' : 'Add Credit Card'}
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Card Nickname *"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              required
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="text"
              placeholder="Bank / Issuer *"
              value={bankIssuer}
              onChange={(e) => setBankIssuer(e.target.value)}
              required
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <select
              value={network}
              onChange={(e) => setNetwork(e.target.value as CardNetwork)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {NETWORKS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={4}
              placeholder="Last 4 Digits *"
              value={lastFour}
              onChange={(e) => setLastFour(e.target.value)}
              required
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-500">Credit Limit *</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={creditLimit}
                onChange={(e) => setCreditLimit(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">Current Outstanding</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={outstanding}
                onChange={(e) => setOutstanding(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-500">Billing Day</label>
              <input
                type="number"
                min="1"
                max="31"
                value={billingDay}
                onChange={(e) => setBillingDay(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">Statement Day</label>
              <input
                type="number"
                min="1"
                max="31"
                value={statementDay}
                onChange={(e) => setStatementDay(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">Due Date *</label>
              <input
                type="date"
                value={paymentDueDate}
                onChange={(e) => setPaymentDueDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-500">Min Due</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={minDue}
                onChange={(e) => setMinDue(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">Total Due</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={totalDue}
                onChange={(e) => setTotalDue(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">Remind (days)</label>
              <input
                type="number"
                min="0"
                value={reminderLeadDays}
                onChange={(e) => setReminderLeadDays(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
            >
              <Plus className="h-4 w-4" />
              {editing ? 'Update Card' : 'Add Card'}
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

        {/* Cards + Activity */}
        <div className="space-y-6 lg:col-span-2">
          {data.creditCards.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              No credit cards registered yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {data.creditCards.map((card) => {
                const avail = calculateAvailableCredit(card);
                const util = calculateCreditUtilization(card);
                return (
                  <div
                    key={card.id}
                    className={`rounded-2xl border bg-white p-4 dark:bg-slate-900 ${
                      card.isActive
                        ? 'border-slate-200 dark:border-slate-800'
                        : 'border-slate-200/60 opacity-60 dark:border-slate-800/60'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="rounded-xl bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          <CardIcon className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="font-semibold">{card.nickname}</h4>
                          <p className="text-xs text-slate-500">
                            {card.bankIssuer} • {card.network} ••{card.lastFourDigits}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => updateCreditCard(card.id, { isActive: !card.isActive })}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Power className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(card);
                            setNickname(card.nickname);
                            setBankIssuer(card.bankIssuer);
                            setNetwork(card.network);
                            setLastFour(card.lastFourDigits);
                            setCreditLimit(fromMinorUnits(card.creditLimitMinor).toString());
                            setOutstanding(fromMinorUnits(card.currentOutstandingMinor).toString());
                            setBillingDay(String(card.billingCycleDay));
                            setStatementDay(String(card.statementGenDay));
                            setPaymentDueDate(card.paymentDueDate);
                            setMinDue(fromMinorUnits(card.minimumDueMinor).toString());
                            setTotalDue(fromMinorUnits(card.totalDueMinor).toString());
                            setReminderLeadDays(String(card.reminderLeadDays));
                            setNotes(card.notes || '');
                          }}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(card)}
                          className="rounded-lg p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-slate-400">Outstanding</span>
                        <p className="font-bold text-rose-600 dark:text-rose-400">
                          {formatCurrency(card.currentOutstandingMinor, currency, customCurrencySymbol)}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-400">Available</span>
                        <p className="font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(avail, currency, customCurrencySymbol)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2.5">
                      <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                        <span>Utilization: {util}%</span>
                        <span>Due: {formatDisplayDate(card.paymentDueDate, dateFormat)}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            util >= 75 ? 'bg-rose-600' : util >= 40 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, util)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Record Purchase / Payment / Refund */}
          {data.creditCards.length > 0 && (
            <form
              onSubmit={handleRecordActivity}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold">Record Card Activity</h3>
                <div className="flex gap-1.5">
                  {(
                    [
                      ['purchase', 'Purchase (Expense)'],
                      ['payment', 'Bill Payment (Settlement)'],
                      ['refund', 'Refund'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setActKind(k)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        actKind === k
                          ? 'bg-slate-900 text-white dark:bg-indigo-600'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={actCardId || data.creditCards[0]?.id}
                  onChange={(e) => setActCardId(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {data.creditCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nickname} (••{c.lastFourDigits})
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={actDate}
                  onChange={(e) => setActDate(e.target.value)}
                  required
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Amount *"
                  value={actAmount}
                  onChange={(e) => setActAmount(e.target.value)}
                  required
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Description *"
                  value={actDesc}
                  onChange={(e) => setActDesc(e.target.value)}
                  required
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                {actKind === 'purchase' && (
                  <select
                    value={actCategoryId}
                    onChange={(e) => setActCategoryId(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    {data.expenseCategories
                      .filter((c) => c.isActive)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                )}
                {actKind === 'payment' && (
                  <select
                    value={actBankId}
                    onChange={(e) => setActBankId(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">Bank Withdrawal (Optional)</option>
                    {data.bankAccounts
                      .filter((a) => a.isActive)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.nickname}
                        </option>
                      ))}
                  </select>
                )}
              </div>

              {actKind === 'purchase' && (
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={recordAsExpense}
                    onChange={(e) => setRecordAsExpense(e.target.checked)}
                  />
                  Record purchase as an Expense Transaction in reports
                </label>
              )}

              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
              >
                Save Card Activity
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Statement / Activity History */}
      {data.creditCardTransactions.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-base font-semibold">Credit Card Statement &amp; Activity History</h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.creditCardTransactions.slice(0, 20).map((t) => {
              const card = data.creditCards.find((c) => c.id === t.cardId);
              return (
                <div key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium">{t.description}</p>
                    <p className="text-xs text-slate-500">
                      {card?.nickname || 'Card'} • <span className="capitalize">{t.kind}</span> •{' '}
                      {formatDisplayDate(t.date, dateFormat)}
                    </p>
                  </div>
                  <span
                    className={`font-semibold ${
                      t.kind === 'purchase'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {t.kind === 'purchase' ? '+' : '-'}
                    {formatCurrency(t.amountMinor, currency, customCurrencySymbol)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        title="Delete Credit Card"
        description={`Delete "${deleting?.nickname}" and its card activity history?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            deleteCreditCard(deleting.id);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
}
