import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Pause,
  Play,
  Plus,
  StopCircle,
  Trash2,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ConfirmModal } from '../components/ConfirmModal';
import { useFinance } from '../context/FinanceContext';
import type { Investment, InvestmentCategory } from '../types/finance';
import { formatCurrency, toMinorUnits } from '../utils/currency';
import { formatDisplayDate, getTodayISO } from '../utils/dates';
import { calculateInvestmentPerformance } from '../utils/financeModules';

const CATEGORIES: Array<{ value: InvestmentCategory; label: string; color: string }> = [
  { value: 'stocks', label: 'Stocks', color: '#3b82f6' },
  { value: 'mutual_fund', label: 'Mutual Funds', color: '#10b981' },
  { value: 'sip', label: 'SIPs', color: '#8b5cf6' },
  { value: 'gold', label: 'Gold', color: '#eab308' },
  { value: 'rd', label: 'Recurring Deposit (RD)', color: '#06b6d4' },
  { value: 'fd', label: 'Fixed Deposit (FD)', color: '#f97316' },
  { value: 'other', label: 'Other Investments', color: '#64748b' },
];

export function InvestmentsModule() {
  const {
    data,
    addInvestment,
    updateInvestment,
    deleteInvestment,
    recordInvestmentCashFlow,
    addSipPlan,
    updateSipPlan,
    recordSipInstallment,
    notify,
  } = useFinance();
  const { currency, customCurrencySymbol, dateFormat } = data.settings;

  const [tab, setTab] = useState<'holdings' | 'sips'>('holdings');
  const [deleting, setDeleting] = useState<Investment | null>(null);

  // Add Investment form
  const [category, setCategory] = useState<InvestmentCategory>('stocks');
  const [name, setName] = useState('');
  const [invested, setInvested] = useState('');
  const [currentVal, setCurrentVal] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(getTodayISO());
  const [metaA, setMetaA] = useState(''); // Ticker / AMC / Gold Type / Bank Name / Custom Type
  const [metaB, setMetaB] = useState(''); // Exchange / Scheme Type / Unit / Interest Rate
  const [qtyOrUnits, setQtyOrUnits] = useState('');
  const [maturityDate, setMaturityDate] = useState('');

  // Cash flow / valuation modal
  const [flowTarget, setFlowTarget] = useState<Investment | null>(null);
  const [flowType, setFlowType] = useState<'contribution' | 'withdrawal' | 'return' | 'valuation'>(
    'contribution'
  );
  const [flowDate, setFlowDate] = useState(getTodayISO());
  const [flowAmount, setFlowAmount] = useState('');
  const [flowNotes, setFlowNotes] = useState('');

  // SIP form
  const [sipName, setSipName] = useState('');
  const [sipScheme, setSipScheme] = useState('');
  const [sipAmount, setSipAmount] = useState('');
  const [sipStart, setSipStart] = useState(getTodayISO());
  const [sipFreq, setSipFreq] = useState<'weekly' | 'monthly' | 'quarterly'>('monthly');
  const [sipTotalInst, setSipTotalInst] = useState('36');

  const portfolioSummary = useMemo(() => {
    let totalInvested = 0;
    let totalCurrent = 0;
    let totalProfitLoss = 0;

    const allocationMap = new Map<InvestmentCategory, number>();

    for (const inv of data.investments.filter((i) => i.status === 'active')) {
      const perf = calculateInvestmentPerformance(inv, data.investmentCashFlows);
      totalInvested += perf.totalContributionsMinor;
      totalCurrent += perf.currentValueMinor;
      totalProfitLoss += perf.profitLossMinor;
      allocationMap.set(
        inv.category,
        (allocationMap.get(inv.category) || 0) + inv.currentValueMinor
      );
    }

    for (const sip of data.sips.filter((s) => s.status !== 'stopped')) {
      totalInvested += sip.totalInvestedMinor;
      totalCurrent += sip.currentPortfolioValueMinor;
      totalProfitLoss += sip.currentPortfolioValueMinor - sip.totalInvestedMinor;
      allocationMap.set('sip', (allocationMap.get('sip') || 0) + sip.currentPortfolioValueMinor);
    }

    const returnsPct =
      totalInvested > 0 ? Number(((totalProfitLoss / totalInvested) * 100).toFixed(2)) : 0;

    const allocation = CATEGORIES.map((c) => ({
      name: c.label,
      color: c.color,
      value: (allocationMap.get(c.value) || 0) / 100,
    })).filter((a) => a.value > 0);

    return { totalInvested, totalCurrent, totalProfitLoss, returnsPct, allocation };
  }, [data.investments, data.investmentCashFlows, data.sips]);

  const handleAddInvestment = (e: React.FormEvent) => {
    e.preventDefault();
    const invMinor = toMinorUnits(invested);
    const curMinor = toMinorUnits(currentVal || invested);
    if (!name.trim() || invMinor <= 0) {
      notify('Investment name and invested amount are required.', 'error');
      return;
    }

    addInvestment({
      category,
      name: name.trim(),
      investedAmountMinor: invMinor,
      currentValueMinor: curMinor,
      purchaseDate,
      status: 'active',
      tickerSymbol: category === 'stocks' ? metaA.trim() || undefined : undefined,
      exchange: category === 'stocks' ? metaB.trim() || undefined : undefined,
      quantity: qtyOrUnits ? parseFloat(qtyOrUnits) : undefined,
      amc: category === 'mutual_fund' ? metaA.trim() || undefined : undefined,
      schemeType: category === 'mutual_fund' ? metaB.trim() || undefined : undefined,
      goldType: category === 'gold' ? (metaA as Investment['goldType']) || 'Digital Gold' : undefined,
      goldUnit: category === 'gold' ? metaB.trim() || 'grams' : undefined,
      bankName: category === 'rd' || category === 'fd' ? metaA.trim() || undefined : undefined,
      interestRatePct:
        category === 'rd' || category === 'fd' ? parseFloat(metaB) || undefined : undefined,
      maturityDate: maturityDate || undefined,
      customTypeName: category === 'other' ? metaA.trim() || undefined : undefined,
    });

    setName('');
    setInvested('');
    setCurrentVal('');
    setMetaA('');
    setMetaB('');
    setQtyOrUnits('');
    setMaturityDate('');
  };

  const handleAddSip = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = toMinorUnits(sipAmount);
    if (!sipName.trim() || !sipScheme.trim() || amt <= 0) {
      notify('SIP name, scheme, and amount are required.', 'error');
      return;
    }
    addSipPlan({
      name: sipName.trim(),
      mutualFundScheme: sipScheme.trim(),
      monthlyAmountMinor: amt,
      startDate: sipStart,
      frequency: sipFreq,
      nextSipDate: sipStart,
      totalInstallments: Math.max(1, parseInt(sipTotalInst, 10) || 12),
      completedInstallments: 0,
      totalInvestedMinor: 0,
      currentPortfolioValueMinor: 0,
      reminderLeadDays: 2,
      status: 'active',
    });
    setSipName('');
    setSipScheme('');
    setSipAmount('');
  };

  const handleFlowSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!flowTarget) return;
    const minor = toMinorUnits(flowAmount);
    if (minor < 0) return;

    if (flowType === 'valuation') {
      updateInvestment(flowTarget.id, { currentValueMinor: minor });
    } else {
      if (minor <= 0) {
        notify('Amount must be greater than zero.', 'error');
        return;
      }
      recordInvestmentCashFlow({
        investmentId: flowTarget.id,
        type: flowType,
        date: flowDate,
        amountMinor: minor,
        notes: flowNotes.trim() || undefined,
      });
    }
    setFlowTarget(null);
    setFlowAmount('');
    setFlowNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Portfolio Dashboard */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Total Invested</p>
          <p className="mt-1 text-xl font-bold">
            {formatCurrency(portfolioSummary.totalInvested, currency, customCurrencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Current Portfolio Value</p>
          <p className="mt-1 text-xl font-bold text-indigo-600 dark:text-indigo-400">
            {formatCurrency(portfolioSummary.totalCurrent, currency, customCurrencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Total Profit / Loss</p>
          <p
            className={`mt-1 text-xl font-bold ${
              portfolioSummary.totalProfitLoss >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {portfolioSummary.totalProfitLoss >= 0 ? '+' : ''}
            {formatCurrency(portfolioSummary.totalProfitLoss, currency, customCurrencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Overall Returns</p>
          <p
            className={`mt-1 text-xl font-bold ${
              portfolioSummary.returnsPct >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {portfolioSummary.returnsPct}%
          </p>
        </div>
      </div>

      {/* Allocation & Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('holdings')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              tab === 'holdings'
                ? 'bg-slate-900 text-white dark:bg-indigo-600'
                : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            Holdings ({data.investments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('sips')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              tab === 'sips'
                ? 'bg-slate-900 text-white dark:bg-indigo-600'
                : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            SIP Plans ({data.sips.length})
          </button>
        </div>
      </div>

      {tab === 'holdings' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleAddInvestment}
            className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-base font-semibold">Add Investment</h3>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as InvestmentCategory)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {CATEGORIES.filter((c) => c.value !== 'sip').map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Investment / Asset Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-500">Invested Amount *</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={invested}
                  onChange={(e) => setInvested(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">Current Value</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Defaults to invested"
                  value={currentVal}
                  onChange={(e) => setCurrentVal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-500">Purchase / Open Date</label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">
                  {category === 'stocks'
                    ? 'Quantity'
                    : category === 'mutual_fund'
                    ? 'Units'
                    : category === 'gold'
                    ? 'Weight / Qty'
                    : 'Maturity Date'}
                </label>
                {category === 'rd' || category === 'fd' ? (
                  <input
                    type="date"
                    value={maturityDate}
                    onChange={(e) => setMaturityDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                ) : (
                  <input
                    type="number"
                    step="0.001"
                    placeholder="Optional"
                    value={qtyOrUnits}
                    onChange={(e) => setQtyOrUnits(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder={
                  category === 'stocks'
                    ? 'Ticker (e.g. TCS)'
                    : category === 'mutual_fund'
                    ? 'AMC Name'
                    : category === 'gold'
                    ? 'Gold Type'
                    : category === 'rd' || category === 'fd'
                    ? 'Bank Name'
                    : 'Custom Type'
                }
                value={metaA}
                onChange={(e) => setMetaA(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                placeholder={
                  category === 'stocks'
                    ? 'Exchange (NSE/BSE)'
                    : category === 'mutual_fund'
                    ? 'Scheme (Equity/Debt)'
                    : category === 'gold'
                    ? 'Unit (grams)'
                    : category === 'rd' || category === 'fd'
                    ? 'Interest Rate %'
                    : 'Notes'
                }
                value={metaB}
                onChange={(e) => setMetaB(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
            >
              <Plus className="h-4 w-4" />
              Create Investment
            </button>
          </form>

          <div className="space-y-4 lg:col-span-2">
            {portfolioSummary.allocation.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="mb-2 text-base font-semibold">Asset Allocation</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={portfolioSummary.allocation}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                    >
                      {portfolioSummary.allocation.map((a) => (
                        <Cell key={a.name} fill={a.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}

            {data.investments.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                No investments recorded yet.
              </div>
            ) : (
              data.investments.map((inv) => {
                const perf = calculateInvestmentPerformance(inv, data.investmentCashFlows);
                return (
                  <div
                    key={inv.id}
                    className={`space-y-3 rounded-2xl border bg-white p-4 dark:bg-slate-900 ${
                      inv.status === 'active'
                        ? 'border-slate-200 dark:border-slate-800'
                        : 'border-slate-200/60 opacity-60 dark:border-slate-800/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold">{inv.name}</h4>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {inv.category.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Purchased {formatDisplayDate(inv.purchaseDate, dateFormat)}
                          {inv.tickerSymbol ? ` • ${inv.tickerSymbol}` : ''}
                          {inv.bankName ? ` • ${inv.bankName}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setFlowTarget(inv);
                            setFlowType('valuation');
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          Update Value
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFlowTarget(inv);
                            setFlowType('contribution');
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          + Add / Withdraw
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateInvestment(inv.id, {
                              status: inv.status === 'active' ? 'archived' : 'active',
                            })
                          }
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(inv)}
                          className="rounded-lg p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                      <div>
                        <span className="text-slate-400">Invested</span>
                        <p className="font-semibold">
                          {formatCurrency(perf.totalContributionsMinor, currency, customCurrencySymbol)}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-400">Current Value</span>
                        <p className="font-semibold">
                          {formatCurrency(perf.currentValueMinor, currency, customCurrencySymbol)}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-400">Profit / Loss</span>
                        <p
                          className={`font-semibold ${
                            perf.profitLossMinor >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {perf.profitLossMinor >= 0 ? '+' : ''}
                          {formatCurrency(perf.profitLossMinor, currency, customCurrencySymbol)}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-400">Returns %</span>
                        <p
                          className={`font-semibold ${
                            perf.returnsPct >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {perf.returnsPct}%
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* SIPs Tab */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleAddSip}
            className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-base font-semibold">Add SIP Plan</h3>
            <input
              type="text"
              placeholder="SIP Name *"
              value={sipName}
              onChange={(e) => setSipName(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="text"
              placeholder="Mutual Fund Scheme *"
              value={sipScheme}
              onChange={(e) => setSipScheme(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min="1"
                step="0.01"
                placeholder="SIP Amount *"
                value={sipAmount}
                onChange={(e) => setSipAmount(e.target.value)}
                required
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <select
                value={sipFreq}
                onChange={(e) => setSipFreq(e.target.value as 'weekly' | 'monthly' | 'quarterly')}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="quarterly">Quarterly</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-500">Start Date</label>
                <input
                  type="date"
                  value={sipStart}
                  onChange={(e) => setSipStart(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">Total Installments</label>
                <input
                  type="number"
                  min="1"
                  value={sipTotalInst}
                  onChange={(e) => setSipTotalInst(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
            >
              <Plus className="h-4 w-4" />
              Add SIP
            </button>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {data.sips.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                No SIP plans created yet.
              </div>
            ) : (
              data.sips.map((sip) => (
                <div
                  key={sip.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold">{sip.name}</h4>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] capitalize dark:bg-slate-800">
                        {sip.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {sip.mutualFundScheme} •{' '}
                      {formatCurrency(sip.monthlyAmountMinor, currency, customCurrencySymbol)} /{' '}
                      {sip.frequency} • {sip.completedInstallments}/{sip.totalInstallments}{' '}
                      installments
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Invested:{' '}
                      {formatCurrency(sip.totalInvestedMinor, currency, customCurrencySymbol)} •
                      Next SIP: {formatDisplayDate(sip.nextSipDate, dateFormat)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {sip.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => recordSipInstallment(sip.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Record Installment
                      </button>
                    )}
                    {sip.status !== 'stopped' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSipPlan(sip.id, {
                            status: sip.status === 'active' ? 'paused' : 'active',
                          })
                        }
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {sip.status === 'active' ? (
                          <Pause className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                      </button>
                    )}
                    {sip.status !== 'stopped' && (
                      <button
                        type="button"
                        onClick={() => updateSipPlan(sip.id, { status: 'stopped' })}
                        className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                      >
                        <StopCircle className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Cash Flow / Valuation Modal */}
      {flowTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleFlowSubmit}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-base font-semibold">{flowTarget.name}</h3>
            <select
              value={flowType}
              onChange={(e) =>
                setFlowType(
                  e.target.value as 'contribution' | 'withdrawal' | 'return' | 'valuation'
                )
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="valuation">Update Current Valuation</option>
              <option value="contribution">Record Additional Contribution</option>
              <option value="withdrawal">Record Withdrawal</option>
              <option value="return">Record Dividend / Interest Return</option>
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={flowDate}
                onChange={(e) => setFlowDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Amount *"
                value={flowAmount}
                onChange={(e) => setFlowAmount(e.target.value)}
                required
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <input
              type="text"
              placeholder="Notes (optional)"
              value={flowNotes}
              onChange={(e) => setFlowNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFlowTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-indigo-600"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        title="Delete Investment"
        description={`Delete "${deleting?.name}" and its cash-flow history?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            deleteInvestment(deleting.id);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
}
