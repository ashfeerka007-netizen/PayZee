import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_SETTINGS,
  SCHEMA_VERSION,
  createInitialAppData,
} from '../data/defaults';
import type {
  AppData,
  ExpenseCategory,
  IncomeCategory,
  PaymentMethod,
  Transaction,
} from '../types/finance';
import { fromMinorUnits } from './currency';

const STORAGE_KEY = 'payzee_expense_tracker_v1';

/**
 * StorageAdapter interface designed so a cloud synchronization adapter
 * (e.g. GitHub Gist, Supabase, Firebase, or custom REST) can be added in a
 * future version without changing UI components.
 */
export interface StorageAdapter {
  load(): { data: AppData; recoveredFromError: boolean; errorMessage?: string };
  save(data: AppData): void;
  clear(): void;
}

export function migrateAppData(raw: unknown): AppData {
  const base = createInitialAppData();
  if (!raw || typeof raw !== 'object') return base;

  const obj = raw as Partial<AppData>;

  return {
    version: SCHEMA_VERSION,
    transactions: Array.isArray(obj.transactions) ? obj.transactions : [],
    incomeCategories:
      Array.isArray(obj.incomeCategories) && obj.incomeCategories.length > 0
        ? obj.incomeCategories
        : DEFAULT_INCOME_CATEGORIES,
    expenseCategories:
      Array.isArray(obj.expenseCategories) && obj.expenseCategories.length > 0
        ? obj.expenseCategories
        : DEFAULT_EXPENSE_CATEGORIES,
    budgets: Array.isArray(obj.budgets) ? obj.budgets : [],
    recurringExpenses: Array.isArray(obj.recurringExpenses) ? obj.recurringExpenses : [],
    paymentMethods:
      Array.isArray(obj.paymentMethods) && obj.paymentMethods.length > 0
        ? obj.paymentMethods
        : DEFAULT_PAYMENT_METHODS,
    settings: {
      ...DEFAULT_SETTINGS,
      ...(obj.settings && typeof obj.settings === 'object' ? obj.settings : {}),
      warningThresholds: {
        ...DEFAULT_SETTINGS.warningThresholds,
        ...(obj.settings?.warningThresholds || {}),
      },
    },
    reminderHistory: Array.isArray(obj.reminderHistory) ? obj.reminderHistory : [],
    bankAccounts: Array.isArray(obj.bankAccounts) ? obj.bankAccounts : [],
    bankTransactions: Array.isArray(obj.bankTransactions) ? obj.bankTransactions : [],
    loans: Array.isArray(obj.loans) ? obj.loans : [],
    loanPayments: Array.isArray(obj.loanPayments) ? obj.loanPayments : [],
    creditCards: Array.isArray(obj.creditCards) ? obj.creditCards : [],
    creditCardTransactions: Array.isArray(obj.creditCardTransactions)
      ? obj.creditCardTransactions
      : [],
    investments: Array.isArray(obj.investments) ? obj.investments : [],
    investmentCashFlows: Array.isArray(obj.investmentCashFlows) ? obj.investmentCashFlows : [],
    sips: Array.isArray(obj.sips) ? obj.sips : [],
    isDemoMode: Boolean(obj.isDemoMode),
  };
}

export const localStorageAdapter: StorageAdapter = {
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { data: createInitialAppData(), recoveredFromError: false };
      }
      const parsed = JSON.parse(raw);
      return { data: migrateAppData(parsed), recoveredFromError: false };
    } catch (err) {
      return {
        data: createInitialAppData(),
        recoveredFromError: true,
        errorMessage:
          err instanceof Error
            ? `Stored data was corrupted and could not be parsed (${err.message}). Loaded clean defaults.`
            : 'Stored data was corrupted. Loaded clean defaults.',
      };
    }
  },
  save(data: AppData) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors silently here; UI can also warn on export
    }
  },
  clear() {
    localStorage.removeItem(STORAGE_KEY);
  },
};

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  data?: AppData;
  summary?: {
    transactionsCount: number;
    budgetsCount: number;
    recurringCount: number;
    incomeCategoriesCount: number;
    expenseCategoriesCount: number;
    paymentMethodsCount: number;
    bankAccountsCount: number;
    loansCount: number;
    creditCardsCount: number;
    investmentsCount: number;
  };
}

export function validateBackupJSON(jsonText: string): BackupValidationResult {
  const errors: string[] = [];
  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { valid: false, errors: ['Invalid JSON file format.'] };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, errors: ['Backup root must be a JSON object.'] };
  }

  const obj = parsed as Record<string, unknown>;

  if (!Array.isArray(obj.transactions)) {
    errors.push('Missing or invalid "transactions" array.');
  } else {
    for (let i = 0; i < Math.min(obj.transactions.length, 50); i++) {
      const t = obj.transactions[i] as Record<string, unknown>;
      if (!t || typeof t.id !== 'string' || typeof t.date !== 'string' || typeof t.amountMinor !== 'number') {
        errors.push(`Transaction at index ${i} is missing required fields (id, date, amountMinor).`);
        break;
      }
    }
  }

  if (obj.budgets !== undefined && !Array.isArray(obj.budgets)) {
    errors.push('Invalid "budgets" field (expected array).');
  }
  if (obj.recurringExpenses !== undefined && !Array.isArray(obj.recurringExpenses)) {
    errors.push('Invalid "recurringExpenses" field (expected array).');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const migrated = migrateAppData(parsed);

  return {
    valid: true,
    errors: [],
    data: migrated,
    summary: {
      transactionsCount: migrated.transactions.length,
      budgetsCount: migrated.budgets.length,
      recurringCount: migrated.recurringExpenses.length,
      incomeCategoriesCount: migrated.incomeCategories.length,
      expenseCategoriesCount: migrated.expenseCategories.length,
      paymentMethodsCount: migrated.paymentMethods.length,
      bankAccountsCount: migrated.bankAccounts.length,
      loansCount: migrated.loans.length,
      creditCardsCount: migrated.creditCards.length,
      investmentsCount: migrated.investments.length,
    },
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildTransactionsCSV(
  transactions: Transaction[],
  incomeCategories: IncomeCategory[],
  expenseCategories: ExpenseCategory[],
  paymentMethods: PaymentMethod[]
): string {
  const catMap = new Map<string, string>();
  incomeCategories.forEach((c) => catMap.set(c.id, c.name));
  expenseCategories.forEach((c) => catMap.set(c.id, c.name));

  const pmMap = new Map<string, string>();
  paymentMethods.forEach((m) => pmMap.set(m.id, m.name));

  const headers = [
    'ID',
    'Date',
    'Type',
    'Category',
    'Subcategory',
    'Amount',
    'Payment Method',
    'Description',
    'Notes',
  ];

  const rows = transactions.map((t) => [
    t.id,
    t.date,
    t.type,
    catMap.get(t.categoryId) || t.categoryId,
    t.subcategoryName || '',
    fromMinorUnits(t.amountMinor).toFixed(2),
    pmMap.get(t.paymentMethodId) || t.paymentMethodId,
    t.description,
    t.notes || '',
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
