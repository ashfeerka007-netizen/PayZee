import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Edit2,
  Plus,
  Power,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useFinance } from '../context/FinanceContext';
import type { BankAccount, BankAccountType } from '../types/finance';
import { formatCurrency, toMinorUnits } from '../utils/currency';
import { formatDisplayDate, getCurrentMonthKey, getTodayISO } from '../utils/dates';
import { calculateCombinedBankBalance } from '../utils/financeModules';

const ACCOUNT_TYPES: Array<{ value: BankAccountType; label: string }> = [
  { value: 'savings', label: 'Savings Account' },
  { value: 'current', label: 'Current Account' },
  { value: 'salary', label: 'Salary Account' },
  { value: 'fd', label: 'Fixed Deposit' },
  { value: 'rd', label: 'Recurring Deposit' },
  { value: 'other', label: 'Other' },
];

export function BankAccountsModule() {
  const {
    data,
    addBankAccount,
    updateBankAccount,
    deleteBankAccount,
    recordBankDepositOrWithdrawal,
    transferBetweenBankAccounts,
    notify,
  } = useFinance();
  const { currency, customCurrencySymbol, dateFormat } = data.settings;

  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [editing, setEditing] = useState<BankAccount | null>(null);
  const [deleting, setDeleting] = useState<BankAccount | null>(null);

  // Account form
  const [bankName, setBankName] = useState('');
  const [holderName, setHolderName] = useState('');
  const [accountType, setAccountType] = useState<BankAccountType>('savings');
  const [nickname, setNickname] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [openingDate, setOpeningDate] = useState(getTodayISO());
  const [ifscCode, setIfscCode] = useState('');
  const [branch, setBranch] = useState('');
  const [notes, setNotes] = useState('');

  // Activity form (deposit / withdrawal / transfer / adjustment)
  const [activityMode, setActivityMode] = useState<
    'deposit' | 'withdrawal' | 'transfer' | 'adjustment'
  >('deposit');
  const [actAccountId, setActAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [actDate, setActDate] = useState(getTodayISO());
  const [actAmount, setActAmount] = useState('');
  const [adjDirection, setAdjDirection] = useState<'add' | 'subtract'>('add');
  const [actDesc, setActDesc] = useState('');
  const [actNotes, setActNotes] = useState('');

  const combinedBalance = useMemo(
    () => calculateCombinedBankBalance(data.bankAccounts),
    [data.bankAccounts]
  );

  const currentMonth = getCurrentMonthKey();
  const monthlyActivity = useMemo(() => {
    const monthTx = data.bankTransactions.filter((t) => t.date.startsWith(currentMonth));
    let inflow = 0;
    let outflow = 0;
    for (const t of monthTx) {
      if (t.balanceDeltaMinor > 0) inflow += t.balanceDeltaMinor;
      else outflow += Math.abs(t.balanceDeltaMinor);
    }
    return { inflow, outflow, count: monthTx.length };
  }, [data.bankTransactions, currentMonth]);

  const accountMap = useMemo(() => {
    const m = new Map<string, BankAccount>();
    data.bankAccounts.forEach((a) => m.set(a.id, a));
    return m;
  }, [data.bankAccounts]);

  const visibleHistory = useMemo(() => {
    return data.bankTransactions.filter((t) =>
      selectedAccountId === 'all' ? true : t.accountId === selectedAccountId
    );
  }, [data.bankTransactions, selectedAccountId]);

  const resetAccountForm = () => {
    setEditing(null);
    setBankName('');
    setHolderName('');
    setAccountType('savings');
    setNickname('');
    setAccountNumber('');
    setOpeningBalance('');
    setOpeningDate(getTodayISO());
    setIfscCode('');
    setBranch('');
    setNotes('');
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankName.trim() || !holderName.trim() || !nickname.trim()) {
      notify('Bank name, holder name, and nickname are required.', 'error');
      return;
    }

    if (editing) {
      updateBankAccount(editing.id, {
        bankName: bankName.trim(),
        accountHolderName: holderName.trim(),
        accountType,
        nickname: nickname.trim(),
        maskedAccountNumber: accountNumber.trim() || undefined,
        openingDate,
        ifscCode: ifscCode.trim() || undefined,
        branch: branch.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    } else {
      addBankAccount({
        bankName: bankName.trim(),
        accountHolderName: holderName.trim(),
        accountType,
        nickname: nickname.trim(),
        maskedAccountNumber: accountNumber.trim() || undefined,
        openingBalanceMinor: toMinorUnits(openingBalance || '0'),
        openingDate,
        ifscCode: ifscCode.trim() || undefined,
        branch: branch.trim() || undefined,
        notes: notes.trim() || undefined,
        isActive: true,
      });
    }
    resetAccountForm();
  };

  const handleRecordActivity = (e: React.FormEvent) => {
    e.preventDefault();
    const sourceId = actAccountId || data.bankAccounts[0]?.id;
    if (!sourceId) {
      notify('Please add a bank account first.', 'error');
      return;
    }
    const minor = toMinorUnits(actAmount);
    if (minor <= 0) {
      notify('Amount must be greater than zero.', 'error');
      return;
    }

    if (activityMode === 'transfer') {
      const destId = toAccountId || data.bankAccounts.find((a) => a.id !== sourceId)?.id || '';
      const ok = transferBetweenBankAccounts({
        fromAccountId: sourceId,
        toAccountId: destId,
        date: actDate,
        amountMinor: minor,
        description: actDesc.trim() || 'Self Account Transfer',
        notes: actNotes.trim() || undefined,
      });
      if (ok) {
        setActAmount('');
        setActDesc('');
        setActNotes('');
      }
      return;
    }

    if (activityMode === 'adjustment' && !actDesc.trim()) {
      notify('Please provide an explanation for manual balance adjustment.', 'error');
      return;
    }

    recordBankDepositOrWithdrawal({
      accountId: sourceId,
      type: activityMode,
      date: actDate,
      amountMinor: activityMode === 'adjustment' && adjDirection === 'subtract' ? -minor : minor,
      description: actDesc.trim() || `${activityMode} entry`,
      notes: actNotes.trim() || undefined,
    });
    setActAmount('');
    setActDesc('');
    setActNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Security Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        <div>
          <p className="font-semibold">Local-Only Privacy & Masking</p>
          <p className="mt-0.5">
            Account numbers are automatically masked (e.g., <code>****1234</code>). Never enter
            internet banking passwords, PINs, CVVs, or OTPs. All data stays in your browser.
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Combined Bank Balance</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatCurrency(combinedBalance, currency, customCurrencySymbol)}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            Across {data.bankAccounts.filter((a) => a.isActive).length} active account(s)
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Monthly Inflows</p>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            +{formatCurrency(monthlyActivity.inflow, currency, customCurrencySymbol)}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">{monthlyActivity.count} entries this month</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Monthly Outflows</p>
          <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">
            -{formatCurrency(monthlyActivity.outflow, currency, customCurrencySymbol)}
          </p>
        </div>
      </div>

      {/* Accounts Grid + Add/Edit Form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSaveAccount}
          className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="text-base font-semibold">
            {editing ? 'Edit Bank Account' : 'Add Bank Account'}
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Bank Name *</label>
              <input
                type="text"
                placeholder="e.g., HDFC Bank"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Nickname *</label>
              <input
                type="text"
                placeholder="e.g., Primary Salary"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Account Holder *
              </label>
              <input
                type="text"
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Account Type</label>
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as BankAccountType)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Account No. (Last 4)
              </label>
              <input
                type="text"
                placeholder="e.g., 1234"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            {!editing && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Opening Balance
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Opening Date</label>
              <input
                type="date"
                value={openingDate}
                onChange={(e) => setOpeningDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">IFSC</label>
              <input
                type="text"
                placeholder="Optional"
                value={ifscCode}
                onChange={(e) => setIfscCode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Branch</label>
              <input
                type="text"
                placeholder="Optional"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <input
            type="text"
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />

          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
            >
              <Plus className="h-4 w-4" />
              {editing ? 'Update Account' : 'Add Account'}
            </button>
            {editing && (
              <button
                type="button"
                onClick={resetAccountForm}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Right 2 Columns: Account Cards + Activity Recorder */}
        <div className="space-y-6 lg:col-span-2">
          {data.bankAccounts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              No bank accounts added yet. Add your first bank account on the left.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {data.bankAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className={`rounded-2xl border bg-white p-4 dark:bg-slate-900 ${
                    acc.isActive
                      ? 'border-slate-200 dark:border-slate-800'
                      : 'border-slate-200/60 opacity-60 dark:border-slate-800/60'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="rounded-xl bg-indigo-50 p-2 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                        <Building2 className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="font-semibold">{acc.nickname}</h4>
                        <p className="text-xs text-slate-500">
                          {acc.bankName} {acc.maskedAccountNumber ? `• ${acc.maskedAccountNumber}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateBankAccount(acc.id, { isActive: !acc.isActive })}
                        title={acc.isActive ? 'Deactivate' : 'Activate'}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Power className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(acc);
                          setBankName(acc.bankName);
                          setHolderName(acc.accountHolderName);
                          setAccountType(acc.accountType);
                          setNickname(acc.nickname);
                          setAccountNumber(acc.maskedAccountNumber || '');
                          setOpeningDate(acc.openingDate);
                          setIfscCode(acc.ifscCode || '');
                          setBranch(acc.branch || '');
                          setNotes(acc.notes || '');
                        }}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(acc)}
                        className="rounded-lg p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-3 text-xl font-bold">
                    {formatCurrency(acc.currentBalanceMinor, currency, customCurrencySymbol)}
                  </p>
                  <p className="mt-0.5 text-[11px] capitalize text-slate-400">
                    {acc.accountType} • Holder: {acc.accountHolderName}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Deposit / Withdrawal / Transfer / Adjustment */}
          {data.bankAccounts.length > 0 && (
            <form
              onSubmit={handleRecordActivity}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold">Account Activity & Transfers</h3>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['deposit', 'Deposit'],
                      ['withdrawal', 'Withdrawal'],
                      ['transfer', 'Self Transfer'],
                      ['adjustment', 'Balance Adjustment'],
                    ] as const
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setActivityMode(m)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        activityMode === m
                          ? 'bg-slate-900 text-white dark:bg-indigo-600'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {activityMode === 'transfer' && (
                <p className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400">
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Transfers between your own accounts are excluded from income &amp; expense reports.
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={actAccountId || data.bankAccounts[0]?.id}
                  onChange={(e) => setActAccountId(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {data.bankAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {activityMode === 'transfer' ? `From: ${a.nickname}` : a.nickname}
                    </option>
                  ))}
                </select>

                {activityMode === 'transfer' && (
                  <select
                    value={
                      toAccountId ||
                      data.bankAccounts.find((a) => a.id !== (actAccountId || data.bankAccounts[0]?.id))
                        ?.id ||
                      ''
                    }
                    onChange={(e) => setToAccountId(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    {data.bankAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        To: {a.nickname}
                      </option>
                    ))}
                  </select>
                )}

                {activityMode === 'adjustment' && (
                  <select
                    value={adjDirection}
                    onChange={(e) => setAdjDirection(e.target.value as 'add' | 'subtract')}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="add">Increase Balance (+)</option>
                    <option value="subtract">Decrease Balance (-)</option>
                  </select>
                )}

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
                  placeholder="Amount"
                  value={actAmount}
                  onChange={(e) => setActAmount(e.target.value)}
                  required
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder={
                    activityMode === 'adjustment'
                      ? 'Explanation for adjustment (required)'
                      : 'Description'
                  }
                  value={actDesc}
                  onChange={(e) => setActDesc(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  Record {activityMode}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Account Transaction History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold">Account Transaction History</h3>
          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">All Accounts</option>
            {data.bankAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nickname}
              </option>
            ))}
          </select>
        </div>

        {visibleHistory.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No bank account activity yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleHistory.slice(0, 25).map((item) => {
              const acc = accountMap.get(item.accountId);
              const isPositive = item.balanceDeltaMinor >= 0;
              return (
                <div key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium">{item.description}</p>
                    <p className="text-xs text-slate-500">
                      {acc?.nickname || 'Account'} •{' '}
                      <span className="capitalize">{item.type.replace('_', ' ')}</span> •{' '}
                      {formatDisplayDate(item.date, dateFormat)}
                    </p>
                  </div>
                  <span
                    className={`font-semibold ${
                      isPositive
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isPositive ? '+' : '-'}
                    {formatCurrency(Math.abs(item.balanceDeltaMinor), currency, customCurrencySymbol)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleting)}
        title="Delete Bank Account"
        description={`Delete "${deleting?.nickname}" and its bank ledger history? Existing income/expense transactions will remain preserved.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            deleteBankAccount(deleting.id);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
}
