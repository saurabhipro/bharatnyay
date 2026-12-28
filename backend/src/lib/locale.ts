import { ar } from "@/content/ar";
import { en, type Dictionary } from "@/content/en";
import { isLocale, type Locale } from "@/lib/paths";

export function dictionary(locale: Locale): Dictionary {
  return locale === "ar" ? ar : en;
}

export function loadDictionary(locale: string) {
  if (!isLocale(locale)) return null;
  return { locale, t: dictionary(locale) };
}
