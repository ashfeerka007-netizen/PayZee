import type {
  BankAccount,
  CreditCard,
  Investment,
  InvestmentCashFlow,
  Loan,
  LoanFrequency,
} from '../types/finance';
import { diffDaysISO, getTodayISO, toISODate } from './dates';

/**
 * Mask an account number so only the last 4 digits are stored/displayed.
 */
export function maskAccountNumber(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw.replace(/\s+/g, '');
  if (!cleaned) return '';
  const last4 = cleaned.slice(-4);
  return `****${last4}`;
}

export function calculateCombinedBankBalance(accounts: BankAccount[]): number {
  return accounts
    .filter((a) => a.isActive)
    .reduce((sum, a) => sum + a.currentBalanceMinor, 0);
}

// ==========================================
// LOAN CALCULATIONS & AMORTIZATION
// ==========================================

export function getLoanPeriodsPerYear(freq: LoanFrequency): number {
  switch (freq) {
    case 'monthly':
      return 12;
    case 'quarterly':
      return 4;
    case 'half-yearly':
      return 2;
    case 'yearly':
      return 1;
  }
}

export function advanceLoanDueDate(currentDueDate: string, freq: LoanFrequency): string {
  const [y, m, d] = currentDueDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const monthsToAdd =
    freq === 'monthly' ? 1 : freq === 'quarterly' ? 3 : freq === 'half-yearly' ? 6 : 12;
  dt.setMonth(dt.getMonth() + monthsToAdd);
  return toISODate(dt);
}

export function calculateNextEmiSplit(
  outstandingPrincipalMinor: number,
  annualRatePct: number,
  emiAmountMinor: number,
  frequency: LoanFrequency,
  isInterestFree: boolean
): { principalMinor: number; interestMinor: number } {
  if (outstandingPrincipalMinor <= 0) {
    return { principalMinor: 0, interestMinor: 0 };
  }
  if (isInterestFree || annualRatePct <= 0) {
    const principalMinor = Math.min(outstandingPrincipalMinor, emiAmountMinor);
    return { principalMinor, interestMinor: 0 };
  }

  const periodsPerYear = getLoanPeriodsPerYear(frequency);
  const periodicRate = annualRatePct / 100 / periodsPerYear;
  const interestMinor = Math.round(outstandingPrincipalMinor * periodicRate);
  const principalMinor = Math.min(
    outstandingPrincipalMinor,
    Math.max(0, emiAmountMinor - interestMinor)
  );

  return { principalMinor, interestMinor };
}

export interface AmortizationRow {
  installmentNumber: number;
  dueDate: string;
  emiMinor: number;
  principalMinor: number;
  interestMinor: number;
  closingBalanceMinor: number;
}

export function generateAmortizationSchedule(
  loan: Loan,
  maxRows = 60
): AmortizationRow[] {
  if (loan.outstandingPrincipalMinor <= 0 || loan.emiAmountMinor <= 0) return [];

  const rows: AmortizationRow[] = [];
  let balance = loan.outstandingPrincipalMinor;
  let dueDate = loan.nextDueDate;
  const isInterestFree = loan.interestType === 'interest-free' || loan.interestRatePct <= 0;

  for (let i = 1; i <= maxRows && balance > 0; i++) {
    const { principalMinor, interestMinor } = calculateNextEmiSplit(
      balance,
      loan.interestRatePct,
      loan.emiAmountMinor,
      loan.frequency,
      isInterestFree
    );

    if (principalMinor <= 0) {
      // EMI does not cover interest; avoid infinite loop
      break;
    }

    const totalMinor = principalMinor + interestMinor;
    balance = Math.max(0, balance - principalMinor);

    rows.push({
      installmentNumber: i,
      dueDate,
      emiMinor: totalMinor,
      principalMinor,
      interestMinor,
      closingBalanceMinor: balance,
    });

    dueDate = advanceLoanDueDate(dueDate, loan.frequency);
  }

  return rows;
}

// ==========================================
// CREDIT CARD CALCULATIONS & ALERTS
// ==========================================

export function calculateAvailableCredit(card: CreditCard): number {
  return Math.max(0, card.creditLimitMinor - card.currentOutstandingMinor);
}

export function calculateCreditUtilization(card: CreditCard): number {
  if (card.creditLimitMinor <= 0) return 0;
  return Number(((card.currentOutstandingMinor / card.creditLimitMinor) * 100).toFixed(2));
}

export interface CreditCardAlert {
  card: CreditCard;
  daysUntilDue: number;
  isOverdue: boolean;
  isDueToday: boolean;
  isWithinReminderWindow: boolean;
  isHighUtilization: boolean;
  utilizationPct: number;
}

export function evaluateCreditCardAlerts(
  cards: CreditCard[],
  referenceDate = getTodayISO()
): CreditCardAlert[] {
  return cards
    .filter((c) => c.isActive)
    .map((card) => {
      const daysUntilDue = diffDaysISO(referenceDate, card.paymentDueDate);
      const utilizationPct = calculateCreditUtilization(card);
      const hasBalanceDue = card.totalDueMinor > 0 || card.currentOutstandingMinor > 0;
      return {
        card,
        daysUntilDue,
        isOverdue: hasBalanceDue && daysUntilDue < 0,
        isDueToday: hasBalanceDue && daysUntilDue === 0,
        isWithinReminderWindow: hasBalanceDue && daysUntilDue <= card.reminderLeadDays,
        isHighUtilization: utilizationPct >= 75,
        utilizationPct,
      };
    })
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}

// ==========================================
// INVESTMENT CASH-FLOW & RETURN CALCULATIONS
// ==========================================

export interface InvestmentPerformance {
  totalContributionsMinor: number;
  totalWithdrawalsMinor: number;
  totalReturnsReceivedMinor: number;
  netInvestedMinor: number;
  currentValueMinor: number;
  profitLossMinor: number;
  returnsPct: number;
}

export function calculateInvestmentPerformance(
  inv: Investment,
  cashFlows: InvestmentCashFlow[]
): InvestmentPerformance {
  const flows = cashFlows.filter((f) => f.investmentId === inv.id);

  if (flows.length === 0) {
    const profitLossMinor = inv.currentValueMinor - inv.investedAmountMinor;
    const returnsPct =
      inv.investedAmountMinor > 0
        ? Number(((profitLossMinor / inv.investedAmountMinor) * 100).toFixed(2))
        : 0;
    return {
      totalContributionsMinor: inv.investedAmountMinor,
      totalWithdrawalsMinor: 0,
      totalReturnsReceivedMinor: 0,
      netInvestedMinor: inv.investedAmountMinor,
      currentValueMinor: inv.currentValueMinor,
      profitLossMinor,
      returnsPct,
    };
  }

  let totalContributionsMinor = 0;
  let totalWithdrawalsMinor = 0;
  let totalReturnsReceivedMinor = 0;

  for (const f of flows) {
    if (f.type === 'contribution') totalContributionsMinor += f.amountMinor;
    else if (f.type === 'withdrawal') totalWithdrawalsMinor += f.amountMinor;
    else if (f.type === 'return') totalReturnsReceivedMinor += f.amountMinor;
  }

  // Accurate cash-flow accounting:
  // Total Gain = (Current Value + Withdrawals + Dividends/Interest Returns) - Total Contributions
  const profitLossMinor =
    inv.currentValueMinor +
    totalWithdrawalsMinor +
    totalReturnsReceivedMinor -
    totalContributionsMinor;

  const returnsPct =
    totalContributionsMinor > 0
      ? Number(((profitLossMinor / totalContributionsMinor) * 100).toFixed(2))
      : 0;

  return {
    totalContributionsMinor,
    totalWithdrawalsMinor,
    totalReturnsReceivedMinor,
    netInvestedMinor: Math.max(0, totalContributionsMinor - totalWithdrawalsMinor),
    currentValueMinor: inv.currentValueMinor,
    profitLossMinor,
    returnsPct,
  };
}
