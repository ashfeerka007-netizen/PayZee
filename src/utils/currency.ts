export const SUPPORTED_CURRENCIES = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', locale: 'en-IN' },
  { code: 'USD', name: 'US Dollar', symbol: '$', locale: 'en-US' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED ', locale: 'en-AE' },
  { code: 'EUR', name: 'Euro', symbol: '€', locale: 'en-IE' },
  { code: 'GBP', name: 'British Pound', symbol: '£', locale: 'en-GB' },
];

/**
 * Convert a decimal currency input (e.g. 1250.50) to integer minor units (125050).
 * Avoids IEEE 754 floating-point drift in financial totals.
 */
export function toMinorUnits(value: number | string): number {
  const numeric = typeof value === 'string' ? parseFloat(value.replace(/,/g, '').trim()) : value;
  if (!Number.isFinite(numeric)) return 0;
  return Math.round(numeric * 100);
}

/**
 * Convert integer minor units (e.g. 125050) to major decimal units (1250.50).
 */
export function fromMinorUnits(minor: number): number {
  return minor / 100;
}

/**
 * Format integer minor units according to the active currency.
 * Uses Indian numbering system (e.g. ₹1,25,000.00) when INR is selected.
 */
export function formatCurrency(
  minor: number,
  currencyCode = 'INR',
  customSymbol?: string
): string {
  const major = fromMinorUnits(minor);
  const preset = SUPPORTED_CURRENCIES.find((c) => c.code === currencyCode);

  if (preset) {
    try {
      return new Intl.NumberFormat(preset.locale, {
        style: 'currency',
        currency: preset.code,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(major);
    } catch {
      return `${preset.symbol}${major.toFixed(2)}`;
    }
  }

  const symbol = customSymbol?.trim() || `${currencyCode} `;
  const formattedNumber = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(major));

  return major < 0 ? `-${symbol}${formattedNumber}` : `${symbol}${formattedNumber}`;
}

export function formatCompactCurrency(
  minor: number,
  currencyCode = 'INR',
  customSymbol?: string
): string {
  const major = fromMinorUnits(minor);
  const preset = SUPPORTED_CURRENCIES.find((c) => c.code === currencyCode);
  const symbol = preset?.symbol ?? (customSymbol?.trim() || `${currencyCode} `);
  const abs = Math.abs(major);
  const sign = major < 0 ? '-' : '';

  if (currencyCode === 'INR') {
    if (abs >= 10_000_000) return `${sign}${symbol}${(abs / 10_000_000).toFixed(1)}Cr`;
    if (abs >= 100_000) return `${sign}${symbol}${(abs / 100_000).toFixed(1)}L`;
    if (abs >= 1_000) return `${sign}${symbol}${(abs / 1_000).toFixed(1)}K`;
  } else {
    if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${sign}${symbol}${(abs / 1_000).toFixed(1)}K`;
  }

  return formatCurrency(minor, currencyCode, customSymbol);
}
