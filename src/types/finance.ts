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
  | 'reports'
  | 'payment-methods'
  | 'backup'
  | 'settings';
