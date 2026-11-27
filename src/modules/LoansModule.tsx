import React, { useMemo, useState } from 'react';
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit2,
  Plus,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useFinance } from '../context/FinanceContext';
import type { Loan, LoanFrequency, LoanInterestType, LoanType } from '../types/finance';
import { formatCurrency, fromMinorUnits, toMinorUnits } from '../utils/currency';
import { diffDaysISO, formatDisplayDate, getTodayISO } from '../utils/dates';
import {
  calculateNextEmiSplit,
  generateAmortizationSchedule,
} from '../utils/financeModules';

const LOAN_TYPES: Array<{ value: LoanType; label: string }> = [
  { value: 'personal', label: 'Personal Loan' },
  { value: 'home', label: 'Home Loan' },
  { value: 'vehicle', label: 'Vehicle Loan' },
  { value: 'education', label: 'Education Loan' },
  { value: 'gold', label: 'Gold Loan' },
  { value: 'business', label: 'Business Loan' },
  { value: 'interest-free', label: 'Interest-Free Loan' },
  { value: 'other', label: 'Other Loans' },
];

export function LoansModule() {
  const { data, addLoan, updateLoan, deleteLoan, recordLoanPayment, notify } = useFinance();
  const { currency, customCurrencySymbol, dateFormat } = data.settings;

  const [editing, setEditing] = useState<Loan | null>(null);
  const [deleting, setDeleting] = useState<Loan | null>(null);
  const [expandedScheduleId, setExpandedScheduleId] = useState<string | null>(null);

  // Payment modal state
  const [payingLoan, setPayingLoan] = useState<Loan | null>(null);
  const [payType, setPayType] = useState<'emi' | 'prepayment'>('emi');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payTotal, setPayTotal] = useState('');
  const [payPrincipal, setPayPrincipal] = useState('');
  const [payInterest, setPayInterest] = useState('');
  const [payBankId, setPayBankId] = useState('');
  const [createExpenseTx, setCreateExpenseTx] = useState(true);

  // Loan form
  const [name, setName] = useState('');
  const [lenderName, setLenderName] = useState('');
  const [loanType, setLoanType] = useState<LoanType>('personal');
  const [originalPrincipal, setOriginalPrincipal] = useState('');
  const [outstandingPrincipal, setOutstandingPrincipal] = useState('');
  const [interestRate, setInterestRate] = useState('9.5');
  const [interestType, setInterestType] = useState<LoanInterestType>('fixed');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [tenureMonths, setTenureMonths] = useState('36');
  const [emiAmount, setEmiAmount] = useState('');
  const [nextDueDate, setNextDueDate] = useState(getTodayISO());
  const [frequency, setFrequency] = useState<LoanFrequency>('monthly');
  const [accountRef, setAccountRef] = useState('');
  const [notes, setNotes] = useState('');

  const activeLoans = useMemo(
    () => data.loans.filter((l) => l.status === 'active'),
    [data.loans]
  );

  const totalOutstanding = useMemo(
    () => activeLoans.reduce((sum, l) => sum + l.outstandingPrincipalMinor, 0),
    [activeLoans]
  );

  const lenderBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of activeLoans) {
      map.set(l.lenderName, (map.get(l.lenderName) || 0) + l.outstandingPrincipalMinor);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [activeLoans]);

  const upcomingReminders = useMemo(() => {
    const today = getTodayISO();
    return activeLoans
      .map((l) => ({ loan: l, daysUntil: diffDaysISO(today, l.nextDueDate) }))
      .filter((x) => x.daysUntil <= 7)
      .sort((a, b) => a.daysUntil - b.daysUntil);
  }, [activeLoans]);

  const resetForm = () => {
    setEditing(null);
    setName('');
    setLenderName('');
    setLoanType('personal');
    setOriginalPrincipal('');
    setOutstandingPrincipal('');
    setInterestRate('9.5');
    setInterestType('fixed');
    setStartDate(getTodayISO());
    setTenureMonths('36');
    setEmiAmount('');
    setNextDueDate(getTodayISO());
    setFrequency('monthly');
    setAccountRef('');
    setNotes('');
  };

  const handleSaveLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const origMinor = toMinorUnits(originalPrincipal);
    const outMinor = toMinorUnits(outstandingPrincipal || originalPrincipal);
    const emiMinor = toMinorUnits(emiAmount);
    if (!name.trim() || !lenderName.trim() || origMinor <= 0 || emiMinor <= 0) {
      notify('Please fill loan name, lender, principal, and EMI amount.', 'error');
      return;
    }

    const payload = {
      name: name.trim(),
      lenderName: lenderName.trim(),
      loanType,
      originalPrincipalMinor: origMinor,
      outstandingPrincipalMinor: outMinor,
      interestRatePct: interestType === 'interest-free' ? 0 : Math.max(0, parseFloat(interestRate) || 0),
      interestType,
      startDate,
      tenureMonths: Math.max(1, parseInt(tenureMonths, 10) || 12),
      emiAmountMinor: emiMinor,
      nextDueDate,
      frequency,
      accountReference: accountRef.trim() || undefined,
      notes: notes.trim() || undefined,
      status: editing ? editing.status : ('active' as const),
    };

    if (editing) {
      updateLoan(editing.id, payload);
    } else {
      addLoan(payload);
    }
    resetForm();
  };

  const openPaymentModal = (loan: Loan, kind: 'emi' | 'prepayment') => {
    setPayingLoan(loan);
    setPayType(kind);
    setPayDate(getTodayISO());
    setPayBankId('');
    setCreateExpenseTx(true);

    if (kind === 'emi') {
      const split = calculateNextEmiSplit(
        loan.outstandingPrincipalMinor,
        loan.interestRatePct,
        loan.emiAmountMinor,
        loan.frequency,
        loan.interestType === 'interest-free' || loan.loanType === 'interest-free'
      );
      const total = split.principalMinor + split.interestMinor;
      setPayTotal(fromMinorUnits(total).toFixed(2));
      setPayPrincipal(fromMinorUnits(split.principalMinor).toFixed(2));
      setPayInterest(fromMinorUnits(split.interestMinor).toFixed(2));
    } else {
      setPayTotal('');
      setPayPrincipal('');
      setPayInterest('0');
    }
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingLoan) return;
    const totalMinor = toMinorUnits(payTotal);
    const principalMinor = toMinorUnits(payPrincipal || payTotal);
    const interestMinor = toMinorUnits(payInterest || '0');
    if (totalMinor <= 0 || principalMinor < 0 || interestMinor < 0) {
      notify('Please enter valid payment amounts.', 'error');
      return;
    }
    const ok = recordLoanPayment({
      loanId: payingLoan.id,
      paymentDate: payDate,
      dueDate: payType === 'emi' ? payingLoan.nextDueDate : undefined,
      totalAmountMinor: totalMinor,
      principalComponentMinor: principalMinor,
      interestComponentMinor: interestMinor,
      paymentType: payType,
      bankAccountId: payBankId || undefined,
      createExpenseTransaction: createExpenseTx,
    });
    if (ok) setPayingLoan(null);
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Total Outstanding Loans</p>
          <p className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {formatCurrency(totalOutstanding, currency, customCurrencySymbol)}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">{activeLoans.length} active loan(s)</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500">Lender-wise Outstanding Balance</p>
          {lenderBreakdown.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">No active loans.</p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {lenderBreakdown.map(([lender, amt]) => (
                <div
                  key={lender}
                  className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs dark:bg-slate-800"
                >
                  <span className="font-medium">{lender}:</span>{' '}
                  <span className="font-semibold text-rose-600 dark:text-rose-400">
                    {formatCurrency(amt, currency, customCurrencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming EMI Reminders */}
      {upcomingReminders.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/40">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <CalendarClock className="h-4 w-4 text-amber-600" />
            Upcoming / Overdue EMI Reminders
          </div>
          <ul className="mt-2 space-y-1 text-xs text-amber-800 dark:text-amber-300">
            {upcomingReminders.map(({ loan, daysUntil }) => (
              <li key={loan.id}>
                <strong>{loan.name}</strong> ({loan.lenderName}) —{' '}
                {formatCurrency(loan.emiAmountMinor, currency, customCurrencySymbol)} •{' '}
                {daysUntil < 0
                  ? `Overdue by ${Math.abs(daysUntil)}d`
                  : daysUntil === 0
                  ? 'Due today'
                  : `Due in ${daysUntil}d`}{' '}
                ({formatDisplayDate(loan.nextDueDate, dateFormat)})
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Add/Edit Loan Form */}
        <form
          onSubmit={handleSaveLoan}
          className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="text-base font-semibold">{editing ? 'Edit Loan' : 'Add Loan'}</h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Loan Name *</label>
              <input
                type="text"
                placeholder="e.g., Home Loan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Lender / Bank *</label>
              <input
                type="text"
                placeholder="e.g., SBI"
                value={lenderName}
                onChange={(e) => setLenderName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Loan Type</label>
              <select
                value={loanType}
                onChange={(e) => {
                  const v = e.target.value as LoanType;
                  setLoanType(v);
                  if (v === 'interest-free') setInterestType('interest-free');
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {LOAN_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Interest Type</label>
              <select
                value={interestType}
                onChange={(e) => setInterestType(e.target.value as LoanInterestType)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="fixed">Fixed</option>
                <option value="floating">Floating</option>
                <option value="interest-free">Interest-Free</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Original Principal *
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={originalPrincipal}
                onChange={(e) => setOriginalPrincipal(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Outstanding Principal
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Defaults to original"
                value={outstandingPrincipal}
                onChange={(e) => setOutstandingPrincipal(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Rate (% p.a.)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={interestType === 'interest-free'}
                value={interestType === 'interest-free' ? '0' : interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Tenure (mo)</label>
              <input
                type="number"
                min="1"
                value={tenureMonths}
                onChange={(e) => setTenureMonths(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">EMI Amount *</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={emiAmount}
                onChange={(e) => setEmiAmount(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Next Due *</label>
              <input
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Frequency</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as LoanFrequency)}
                className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="half-yearly">Half-yearly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <input
            type="text"
            placeholder="Loan Account Reference (optional)"
            value={accountRef}
            onChange={(e) => setAccountRef(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />

          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
            >
              <Plus className="h-4 w-4" />
              {editing ? 'Update Loan' : 'Add Loan'}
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

        {/* Loans List & Amortization */}
        <div className="space-y-4 lg:col-span-2">
          {data.loans.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              No loans recorded.
            </div>
          ) : (
            data.loans.map((loan) => {
              const repaidMinor = Math.max(
                0,
                loan.originalPrincipalMinor - loan.outstandingPrincipalMinor
              );
              const progressPct =
                loan.originalPrincipalMinor > 0
                  ? Math.min(100, Math.round((repaidMinor / loan.originalPrincipalMinor) * 100))
                  : 0;
              const schedule =
                expandedScheduleId === loan.id ? generateAmortizationSchedule(loan, 24) : [];
              const loanPayments = data.loanPayments.filter((p) => p.loanId === loan.id);

              return (
                <div
                  key={loan.id}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-base font-semibold">{loan.name}</h4>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {loan.loanType}
                        </span>
                        {loan.status !== 'active' && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-emerald-700">
                            {loan.status}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {loan.lenderName} • {loan.interestRatePct}% ({loan.interestType}) • EMI:{' '}
                        {formatCurrency(loan.emiAmountMinor, currency, customCurrencySymbol)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {loan.status === 'active' && (
                        <>
                          <button
                            type="button"
                            onClick={() => openPaymentModal(loan, 'emi')}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Pay EMI
                          </button>
                          <button
                            type="button"
                            onClick={() => openPaymentModal(loan, 'prepayment')}
                            className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            Prepay Principal
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          updateLoan(loan.id, {
                            status: loan.status === 'archived' ? 'active' : 'archived',
                          })
                        }
                        title="Archive"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(loan);
                          setName(loan.name);
                          setLenderName(loan.lenderName);
                          setLoanType(loan.loanType);
                          setOriginalPrincipal(fromMinorUnits(loan.originalPrincipalMinor).toString());
                          setOutstandingPrincipal(
                            fromMinorUnits(loan.outstandingPrincipalMinor).toString()
                          );
                          setInterestRate(String(loan.interestRatePct));
                          setInterestType(loan.interestType);
                          setStartDate(loan.startDate);
                          setTenureMonths(String(loan.tenureMonths));
                          setEmiAmount(fromMinorUnits(loan.emiAmountMinor).toString());
                          setNextDueDate(loan.nextDueDate);
                          setFrequency(loan.frequency);
                          setAccountRef(loan.accountReference || '');
                          setNotes(loan.notes || '');
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(loan)}
                        className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div>
                      <span className="text-slate-400">Original</span>
                      <p className="font-semibold">
                        {formatCurrency(loan.originalPrincipalMinor, currency, customCurrencySymbol)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Principal Repaid</span>
                      <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(repaidMinor, currency, customCurrencySymbol)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Outstanding</span>
                      <p className="font-semibold text-rose-600 dark:text-rose-400">
                        {formatCurrency(loan.outstandingPrincipalMinor, currency, customCurrencySymbol)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Next Due</span>
                      <p className="font-semibold">
                        {formatDisplayDate(loan.nextDueDate, dateFormat)}
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                      <span>Completion Progress: {progressPct}%</span>
                      <span>
                        Remaining Est. Installments: {generateAmortizationSchedule(loan, 360).length}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedScheduleId(expandedScheduleId === loan.id ? null : loan.id)
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400"
                  >
                    {expandedScheduleId === loan.id ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" /> Hide Schedule &amp; History
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" /> View Amortization Schedule &amp;
                        History ({loanPayments.length})
                      </>
                    )}
                  </button>

                  {expandedScheduleId === loan.id && (
                    <div className="space-y-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                      {loanPayments.length > 0 && (
                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase text-slate-400">
                            Recorded Repayment History
                          </p>
                          <div className="space-y-1 text-xs">
                            {loanPayments.map((p) => (
                              <div key={p.id} className="flex justify-between">
                                <span>
                                  {formatDisplayDate(p.paymentDate, dateFormat)} ({p.paymentType})
                                </span>
                                <span>
                                  Total: {formatCurrency(p.totalAmountMinor, currency, customCurrencySymbol)}{' '}
                                  | Principal:{' '}
                                  {formatCurrency(p.principalComponentMinor, currency, customCurrencySymbol)}{' '}
                                  | Interest:{' '}
                                  {formatCurrency(p.interestComponentMinor, currency, customCurrencySymbol)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {schedule.length > 0 && (
                        <div className="overflow-x-auto">
                          <p className="mb-2 text-xs font-semibold uppercase text-slate-400">
                            Estimated Amortization Schedule (Next {schedule.length} installments)
                          </p>
                          <table className="w-full text-left text-xs">
                            <thead className="text-slate-400">
                              <tr>
                                <th className="py-1">#</th>
                                <th className="py-1">Due Date</th>
                                <th className="py-1 text-right">Principal</th>
                                <th className="py-1 text-right">Interest</th>
                                <th className="py-1 text-right">Closing Balance</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {schedule.slice(0, 12).map((row) => (
                                <tr key={row.installmentNumber}>
                                  <td className="py-1">{row.installmentNumber}</td>
                                  <td className="py-1">{formatDisplayDate(row.dueDate, dateFormat)}</td>
                                  <td className="py-1 text-right">
                                    {formatCurrency(row.principalMinor, currency, customCurrencySymbol)}
                                  </td>
                                  <td className="py-1 text-right">
                                    {formatCurrency(row.interestMinor, currency, customCurrencySymbol)}
                                  </td>
                                  <td className="py-1 text-right">
                                    {formatCurrency(row.closingBalanceMinor, currency, customCurrencySymbol)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Record Payment Modal */}
      {payingLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmPayment}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-base font-semibold">
              {payType === 'emi' ? `Record EMI — ${payingLoan.name}` : `Principal Prepayment — ${payingLoan.name}`}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-500">Payment Date</label>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">Total Paid</label>
                <input
                  type="number"
                  step="0.01"
                  value={payTotal}
                  onChange={(e) => {
                    setPayTotal(e.target.value);
                    if (payType === 'prepayment') setPayPrincipal(e.target.value);
                  }}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">Principal Component</label>
                <input
                  type="number"
                  step="0.01"
                  value={payPrincipal}
                  onChange={(e) => setPayPrincipal(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">Interest Component</label>
                <input
                  type="number"
                  step="0.01"
                  value={payInterest}
                  onChange={(e) => setPayInterest(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            {data.bankAccounts.length > 0 && (
              <div>
                <label className="mb-1 block text-xs text-slate-500">
                  Deduct from Bank Account (Optional)
                </label>
                <select
                  value={payBankId}
                  onChange={(e) => setPayBankId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">None</option>
                  {data.bankAccounts
                    .filter((a) => a.isActive)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nickname}
                      </option>
                    ))}
                </select>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={createExpenseTx}
                onChange={(e) => setCreateExpenseTx(e.target.checked)}
              />
              Create Expense Transaction in Financial Reports
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayingLoan(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Confirm Payment
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        title="Delete Loan"
        description={`Delete "${deleting?.name}" and its repayment history?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            deleteLoan(deleting.id);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
}
