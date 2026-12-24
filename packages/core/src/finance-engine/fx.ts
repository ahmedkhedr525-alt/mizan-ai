import type { CurrencyCode, PreferredLang } from "../types";

/**
 * Default USD base exchange rates (1 USD = X currency).
 * Live FX rates can be passed via `rateOverrides` from an external FX provider or DB snapshot.
 */
export const DEFAULT_USD_RATES: Record<CurrencyCode, number> = {
  USD: 1.0,
  EUR: 0.92,
  SAR: 3.75,
  QAR: 3.64,
  EGP: 50.25,
};

export const CURRENCY_METADATA: Record<
  CurrencyCode,
  { symbolEn: string; symbolAr: string; decimals: number; nameEn: string; nameAr: string }
> = {
  EGP: { symbolEn: "EGP", symbolAr: "ج.م", decimals: 2, nameEn: "Egyptian Pound", nameAr: "جنيه مصري" },
  QAR: { symbolEn: "QAR", symbolAr: "ر.ق", decimals: 2, nameEn: "Qatari Riyal", nameAr: "ريال قطري" },
  SAR: { symbolEn: "SAR", symbolAr: "ر.س", decimals: 2, nameEn: "Saudi Riyal", nameAr: "ريال سعودي" },
  USD: { symbolEn: "$", symbolAr: "$", decimals: 2, nameEn: "US Dollar", nameAr: "دولار أمريكي" },
  EUR: { symbolEn: "€", symbolAr: "€", decimals: 2, nameEn: "Euro", nameAr: "يورو" },
};

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function round4(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

export function safeDivide(numerator: number, denominator: number, fallback = 0): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return fallback;
  }
  return numerator / denominator;
}

/**
 * Computes deterministic cross-currency exchange rate from `from` -> `to`.
 * Example: getFxRate("USD", "EGP") => 50.25
 */
export function getFxRate(
  from: CurrencyCode,
  to: CurrencyCode,
  rateOverrides?: Partial<Record<CurrencyCode, number>>,
): number {
  if (from === to) return 1;
  const rates: Record<CurrencyCode, number> = {
    ...DEFAULT_USD_RATES,
    ...rateOverrides,
  };
  const fromPerUsd = rates[from];
  const toPerUsd = rates[to];
  if (!fromPerUsd || !toPerUsd) {
    throw new Error(`Unsupported currency conversion: ${from} -> ${to}`);
  }
  return round4(toPerUsd / fromPerUsd);
}

/**
 * Converts an amount from source currency to target currency using deterministic FX rates.
 */
export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  customRate?: number,
  rateOverrides?: Partial<Record<CurrencyCode, number>>,
): { convertedAmount: number; fxRate: number } {
  const fxRate = customRate && customRate > 0 ? round4(customRate) : getFxRate(from, to, rateOverrides);
  return {
    convertedAmount: round2(amount * fxRate),
    fxRate,
  };
}

/**
 * Formats a currency value cleanly for Arabic or English UI display.
 */
export function formatCurrency(
  amount: number,
  currency: CurrencyCode,
  locale: PreferredLang = "en",
): string {
  const meta = CURRENCY_METADATA[currency];
  const formattedNumber = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.abs(amount) >= 1000 ? 0 : meta.decimals,
  }).format(round2(amount));

  if (locale === "ar") {
    return `${formattedNumber} ${meta.symbolAr}`;
  }
  if (currency === "USD" || currency === "EUR") {
    return `${amount < 0 ? "-" : ""}${meta.symbolEn}${formattedNumber.replace("-", "")}`;
  }
  return `${formattedNumber} ${meta.symbolEn}`;
}

export function formatPercent(ratio: number, locale: PreferredLang = "en"): string {
  const pct = round2(ratio * 100);
  return locale === "ar" ? `%${pct.toFixed(1)}` : `${pct.toFixed(1)}%`;
}
