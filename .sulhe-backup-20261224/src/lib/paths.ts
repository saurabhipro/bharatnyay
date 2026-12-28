export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];

export function isLocale(value: string): value is Locale {
  return value === "en" || value === "ar";
}

export function localePath(locale: Locale, href: string) {
  if (!href || href === "/") return `/${locale}`;
  const path = href.startsWith("/") ? href : `/${href}`;
  return `/${locale}${path}`;
}

export function otherLocale(locale: Locale): Locale {
  return locale === "en" ? "ar" : "en";
}

export function swapLocale(pathname: string, next: Locale) {
  const stripped = pathname.replace(/^\/(en|ar)(?=\/|$)/, "") || "/";
  return localePath(next, stripped);
}
