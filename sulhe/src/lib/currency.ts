import { SULHE } from "@/lib/site";

export const CURRENCIES = {
  AED: { locale: "en-AE", en: "UAE dirham", ar: "درهم إماراتي" },
  INR: { locale: "en-IN", en: "Indian rupee", ar: "روبية هندية" },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;

const HOME: CurrencyCode = SULHE ? "AED" : "INR";
let current: CurrencyCode = HOME;

/** Set from the workspace preference; amounts are stored as plain numbers in the registry currency, never converted. */
export function setCurrency(code: CurrencyCode) {
  current = CURRENCIES[code] ? code : HOME;
}

export function currency() {
  return current;
}

/** Uses the currency code rather than a symbol so PDFs built with the standard fonts can print it (₹ is not in WinAnsi). */
export function money(value: number, code: CurrencyCode = current) {
  return new Intl.NumberFormat(CURRENCIES[code].locale, {
    style: "currency",
    currency: code,
    currencyDisplay: "code",
    maximumFractionDigits: 0,
  })
    .format(value)
    .replace(/\u00a0/g, " ");
}
