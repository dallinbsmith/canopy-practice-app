export const formatCurrency = (
  amount: number,
  currency = 'USD',
  locale = 'en-US'
): string => {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amount);
};

export const formatCurrencyCompact = (
  amount: number,
  currency = 'USD',
  locale = 'en-US'
): string => {
  if (Math.abs(amount) >= 1000000) {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  }

  if (Math.abs(amount) >= 1000) {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  }

  return formatCurrency(amount, currency, locale);
};

export const parseCurrency = (value: string): number => {
  const cleaned = value.replace(/[^0-9.-]/g, '');
  return parseFloat(cleaned) || 0;
};

export const centsToAmount = (cents: number): number => {
  return cents / 100;
};

export const amountToCents = (amount: number): number => {
  return Math.round(amount * 100);
};

export const calculateTax = (amount: number, taxRate: number): number => {
  return Math.round(amount * taxRate * 100) / 100;
};

export const calculateDiscount = (
  amount: number,
  discountType: 'percentage' | 'fixed',
  discountValue: number
): number => {
  if (discountType === 'percentage') {
    return Math.round(amount * (discountValue / 100) * 100) / 100;
  }
  return Math.min(discountValue, amount);
};

export const calculateTotal = (
  subtotal: number,
  taxRate?: number,
  discountType?: 'percentage' | 'fixed',
  discountValue?: number
): {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
} => {
  let discount = 0;
  if (discountType && discountValue) {
    discount = calculateDiscount(subtotal, discountType, discountValue);
  }

  const afterDiscount = subtotal - discount;
  const tax = taxRate ? calculateTax(afterDiscount, taxRate) : 0;
  const total = afterDiscount + tax;

  return {
    subtotal,
    discount,
    tax,
    total: Math.round(total * 100) / 100,
  };
};

export const calculateHourlyAmount = (
  minutes: number,
  hourlyRate: number
): number => {
  return Math.round((minutes / 60) * hourlyRate * 100) / 100;
};

export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'C$',
  AUD: 'A$',
  JPY: '¥',
  CHF: 'CHF',
  CNY: '¥',
  INR: '₹',
  MXN: 'MX$',
};

export const getCurrencySymbol = (currency: string): string => {
  return CURRENCY_SYMBOLS[currency] || currency;
};
