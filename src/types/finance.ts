export type TransactionType = 'income' | 'expense';

export type DateFilterPreset =
  | 'today'
  | 'this-week'
  | 'this-month'
  | 'previous-month'
  | 'custom';

export type RecurringFrequency =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'half-yearly'
  | 'yearly'
  | 'custom';

export type RecurringStatus = 'active' | 'paused' | 'cancelled';

export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';

export type ThemeMode = 'light' | 'dark';

export interface Transaction {
  id: string;
  type: TransactionType;
  date: string; // ISO YYYY-MM-DD
  amountMinor: number; // Integer minor units (e.g. paise/cents)
  categoryId: string;
  subcategoryName?: string;
  paymentMethodId: string;
  bankAccountId?: string;
  creditCardId?: string;
  description: string;
  notes?: string;
  recurringId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IncomeCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  isActive: boolean;
  isDefault?: boolean;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  subcategories: string[];
  isActive: boolean;
  isDefault?: boolean;
}

export interface Budget {
  id: string;
  monthKey: string; // YYYY-MM
  overallLimitMinor: number;
  categoryLimitsMinor: Record<string, number>;
  updatedAt: string;
}

export interface RecurringExpense {
  id: string;
  name: string;
  categoryId: string;
  subcategoryName?: string;
  amountMinor: number;
  paymentMethodId: string;
  dueDate: string; // ISO YYYY-MM-DD
  frequency: RecurringFrequency;
  customIntervalDays?: number;
  reminderLeadDays: number; // 0 = on due date, 1, 3, 7, or custom
  status: RecurringStatus;
  notes?: string;
  lastPaidDate?: string;
  paidDueDates: string[]; // Prevents duplicate transaction generation per dueDate
  createdAt: string;
  updatedAt: string;
}

export interface PaymentMethod {
  id: string;
  name: string;
  icon: string;
  isActive: boolean;
  isDefault?: boolean;
}

export interface BudgetWarningThresholds {
  warning: number; // default 70
  nearLimit: number; // default 90
  exceeded: number; // default 100
}

export interface ApplicationSettings {
  appName: string;
  currency: string; // 'INR', 'USD', 'AED', 'EUR', 'GBP', or custom code
  customCurrencySymbol?: string;
  dateFormat: DateFormatOption;
  financialYearStartMonth: number; // 1-12 (e.g. 4 for April in India, 1 for Jan)
  theme: ThemeMode;
  notificationsEnabled: boolean;
  defaultDashboardPeriod: DateFilterPreset;
  warningThresholds: BudgetWarningThresholds;
  backupReminderDays: number;
  lastBackupAt?: string;
}

export interface ReminderHistory {
  id: string;
  recurringId: string;
  dueDate: string;
  notifiedAt: string;
  channel: 'in-app' | 'browser';
}

// ==========================================
// MODULE 1: BANK ACCOUNT MANAGEMENT
// ==========================================

export type BankAccountType =
  | 'savings'
  | 'current'
  | 'salary'
  | 'fd'
  | 'rd'
  | 'other';

export interface BankAccount {
  id: string;
  bankName: string;
  accountHolderName: string;
  accountType: BankAccountType;
  nickname: string;
  maskedAccountNumber?: string; // Masked only, e.g. ****1234
  openingBalanceMinor: number;
  currentBalanceMinor: number;
  openingDate: string; // ISO YYYY-MM-DD
  ifscCode?: string;
  branch?: string;
  notes?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type BankTransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'transfer_out'
  | 'transfer_in'
  | 'adjustment';

export interface BankTransaction {
  id: string;
  accountId: string;
  type: BankTransactionType;
  date: string; // ISO YYYY-MM-DD
  amountMinor: number; // Positive for deposit/transfer_in, signed or positive with type
  balanceDeltaMinor: number; // Exact signed change applied to account balance
  relatedAccountId?: string;
  linkedTransactionId?: string;
  description: string;
  notes?: string;
  createdAt: string;
}

// ==========================================
// MODULE 2: LOAN MANAGEMENT
// ==========================================

export type LoanType =
  | 'personal'
  | 'home'
  | 'vehicle'
  | 'education'
  | 'gold'
  | 'business'
  | 'interest-free'
  | 'other';

export type LoanInterestType = 'fixed' | 'floating' | 'interest-free';

export type LoanFrequency = 'monthly' | 'quarterly' | 'half-yearly' | 'yearly';

export interface Loan {
  id: string;
  name: string;
  lenderName: string;
  loanType: LoanType;
  originalPrincipalMinor: number;
  outstandingPrincipalMinor: number;
  interestRatePct: number;
  interestType: LoanInterestType;
  startDate: string;
  tenureMonths: number;
  emiAmountMinor: number;
  nextDueDate: string;
  frequency: LoanFrequency;
  accountReference?: string;
  notes?: string;
  status: 'active' | 'closed' | 'archived';
  paidDueDates: string[];
  createdAt: string;
  updatedAt: string;
}

export interface LoanPayment {
  id: string;
  loanId: string;
  paymentDate: string;
  dueDate?: string;
  totalAmountMinor: number;
  principalComponentMinor: number;
  interestComponentMinor: number;
  paymentType: 'emi' | 'prepayment';
  bankAccountId?: string;
  linkedTransactionId?: string;
  notes?: string;
  createdAt: string;
}

// ==========================================
// MODULE 3: CREDIT CARD MANAGEMENT
// ==========================================

export type CardNetwork = 'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Other';

export interface CreditCard {
  id: string;
  nickname: string;
  bankIssuer: string;
  network: CardNetwork;
  lastFourDigits: string; // Never store full card number, CVV, PIN, OTP
  creditLimitMinor: number;
  currentOutstandingMinor: number;
  billingCycleDay: number; // 1-31
  statementGenDay: number; // 1-31
  paymentDueDate: string; // ISO YYYY-MM-DD
  minimumDueMinor: number;
  totalDueMinor: number;
  reminderLeadDays: number;
  notes?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CreditCardTransactionKind = 'purchase' | 'payment' | 'refund';

export interface CreditCardTransaction {
  id: string;
  cardId: string;
  kind: CreditCardTransactionKind;
  date: string;
  amountMinor: number;
  description: string;
  categoryId?: string;
  bankAccountId?: string;
  linkedTransactionId?: string;
  notes?: string;
  createdAt: string;
}

// ==========================================
// MODULE 4: INVESTMENT MANAGEMENT
// ==========================================

export type InvestmentCategory =
  | 'stocks'
  | 'mutual_fund'
  | 'sip'
  | 'gold'
  | 'rd'
  | 'fd'
  | 'other';

export interface Investment {
  id: string;
  category: InvestmentCategory;
  name: string;
  investedAmountMinor: number;
  currentValueMinor: number;
  purchaseDate: string;
  status: 'active' | 'archived';
  notes?: string;
  // Stocks
  companyName?: string;
  exchange?: string;
  tickerSymbol?: string;
  quantity?: number;
  purchasePriceMinor?: number;
  currentMarketPriceMinor?: number;
  brokerageMinor?: number;
  // Mutual Funds
  amc?: string;
  schemeType?: string;
  folioNumber?: string;
  units?: number;
  purchaseNavMinor?: number;
  currentNavMinor?: number;
  // Gold
  goldType?: 'Physical Gold' | 'Digital Gold' | 'Gold ETF' | 'Sovereign Gold Bonds' | 'Other';
  goldUnit?: string;
  // RD & FD
  bankName?: string;
  monthlyDepositMinor?: number;
  interestRatePct?: number;
  maturityDate?: string;
  tenureMonths?: number;
  nextDepositDate?: string;
  fdInterestType?: 'Cumulative' | 'Non-Cumulative';
  maturityValueMinor?: number;
  renewalPreference?: 'Auto-Renew' | 'Credit to Bank' | 'Manual';
  // Other
  customTypeName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvestmentCashFlow {
  id: string;
  investmentId: string;
  type: 'contribution' | 'withdrawal' | 'return';
  date: string;
  amountMinor: number;
  bankAccountId?: string;
  notes?: string;
  createdAt: string;
}

export interface SipPlan {
  id: string;
  name: string;
  mutualFundScheme: string;
  monthlyAmountMinor: number;
  startDate: string;
  frequency: 'weekly' | 'monthly' | 'quarterly';
  nextSipDate: string;
  totalInstallments: number;
  completedInstallments: number;
  totalInvestedMinor: number;
  currentPortfolioValueMinor: number;
  reminderLeadDays: number;
  status: 'active' | 'paused' | 'stopped';
  linkedInvestmentId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppData {
  version: number;
  transactions: Transaction[];
  incomeCategories: IncomeCategory[];
  expenseCategories: ExpenseCategory[];
  budgets: Budget[];
  recurringExpenses: RecurringExpense[];
  paymentMethods: PaymentMethod[];
  settings: ApplicationSettings;
  reminderHistory: ReminderHistory[];
  // Expanded Personal Finance Modules
  bankAccounts: BankAccount[];
  bankTransactions: BankTransaction[];
  loans: Loan[];
  loanPayments: LoanPayment[];
  creditCards: CreditCard[];
  creditCardTransactions: CreditCardTransaction[];
  investments: Investment[];
  investmentCashFlows: InvestmentCashFlow[];
  sips: SipPlan[];
  isDemoMode?: boolean;
}

export type NavigationTab =
  | 'dashboard'
  | 'transactions'
  | 'income'
  | 'expenses'
  | 'categories'
  | 'budget'
  | 'recurring'
  | 'bank-accounts'
  | 'loans'
  | 'credit-cards'
  | 'investments'
  | 'reports'
  | 'payment-methods'
  | 'backup'
  | 'settings';
