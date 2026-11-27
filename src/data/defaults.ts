import type {
  AppData,
  ApplicationSettings,
  ExpenseCategory,
  IncomeCategory,
  PaymentMethod,
} from '../types/finance';

export const SCHEMA_VERSION = 2;

export const DEFAULT_INCOME_CATEGORIES: IncomeCategory[] = [
  { id: 'inc-salary', name: 'Salary', icon: 'Briefcase', color: '#10b981', isActive: true, isDefault: true },
  { id: 'inc-business', name: 'Business Income', icon: 'Building2', color: '#059669', isActive: true, isDefault: true },
  { id: 'inc-freelance', name: 'Freelance Income', icon: 'Laptop', color: '#14b8a6', isActive: true, isDefault: true },
  { id: 'inc-rental', name: 'Rental Income', icon: 'Home', color: '#0ea5e9', isActive: true, isDefault: true },
  { id: 'inc-interest', name: 'Interest Income', icon: 'Percent', color: '#6366f1', isActive: true, isDefault: true },
  { id: 'inc-other', name: 'Other Income', icon: 'PlusCircle', color: '#64748b', isActive: true, isDefault: true },
];

export const DEFAULT_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  {
    id: 'exp-housing',
    name: 'Housing',
    icon: 'Home',
    color: '#3b82f6',
    subcategories: ['Rent', 'Electricity', 'Water', 'Maintenance', 'Repairs'],
    isActive: true,
    isDefault: true,
  },
  {
    id: 'exp-food',
    name: 'Food',
    icon: 'Utensils',
    color: '#f97316',
    subcategories: ['Groceries', 'Vegetables', 'Meat and Fish', 'Restaurant', 'Snacks'],
    isActive: true,
    isDefault: true,
  },
  {
    id: 'exp-transport',
    name: 'Transportation',
    icon: 'Car',
    color: '#8b5cf6',
    subcategories: ['Fuel', 'Public Transport', 'Vehicle Maintenance', 'Insurance'],
    isActive: true,
    isDefault: true,
  },
  {
    id: 'exp-personal',
    name: 'Personal',
    icon: 'User',
    color: '#ec4899',
    subcategories: ['Clothing', 'Healthcare', 'Personal Care', 'Education', 'Entertainment'],
    isActive: true,
    isDefault: true,
  },
  {
    id: 'exp-financial',
    name: 'Financial',
    icon: 'Landmark',
    color: '#06b6d4',
    subcategories: ['Loan EMI', 'Credit Card Payment', 'Insurance Premium', 'Savings', 'Investments'],
    isActive: true,
    isDefault: true,
  },
  {
    id: 'exp-family',
    name: 'Family',
    icon: 'Users',
    color: '#eab308',
    subcategories: ["Children's Expenses", 'Family Support', 'Household Purchases'],
    isActive: true,
    isDefault: true,
  },
  {
    id: 'exp-other',
    name: 'Other',
    icon: 'Package',
    color: '#64748b',
    subcategories: ['Travel', 'Gifts', 'Donations', 'Miscellaneous'],
    isActive: true,
    isDefault: true,
  },
];

export const DEFAULT_PAYMENT_METHODS: PaymentMethod[] = [
  { id: 'pm-cash', name: 'Cash', icon: 'Banknote', isActive: true, isDefault: true },
  { id: 'pm-upi', name: 'UPI', icon: 'Smartphone', isActive: true, isDefault: true },
  { id: 'pm-debit', name: 'Debit Card', icon: 'CreditCard', isActive: true, isDefault: true },
  { id: 'pm-credit', name: 'Credit Card', icon: 'CreditCard', isActive: true, isDefault: true },
  { id: 'pm-bank', name: 'Bank Transfer', icon: 'ArrowLeftRight', isActive: true, isDefault: true },
  { id: 'pm-netbanking', name: 'Net Banking', icon: 'Globe', isActive: true, isDefault: true },
  { id: 'pm-other', name: 'Other', icon: 'Wallet', isActive: true, isDefault: true },
];

export const DEFAULT_SETTINGS: ApplicationSettings = {
  appName: 'Expense Tracker',
  currency: 'INR',
  customCurrencySymbol: '',
  dateFormat: 'DD/MM/YYYY',
  financialYearStartMonth: 4,
  theme: 'light',
  notificationsEnabled: false,
  defaultDashboardPeriod: 'this-month',
  warningThresholds: {
    warning: 70,
    nearLimit: 90,
    exceeded: 100,
  },
  backupReminderDays: 14,
};

export function createInitialAppData(): AppData {
  return {
    version: SCHEMA_VERSION,
    transactions: [],
    incomeCategories: DEFAULT_INCOME_CATEGORIES,
    expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
    budgets: [],
    recurringExpenses: [],
    paymentMethods: DEFAULT_PAYMENT_METHODS,
    settings: DEFAULT_SETTINGS,
    reminderHistory: [],
    bankAccounts: [],
    bankTransactions: [],
    loans: [],
    loanPayments: [],
    creditCards: [],
    creditCardTransactions: [],
    investments: [],
    investmentCashFlows: [],
    sips: [],
    isDemoMode: false,
  };
}
