import type { PreferredLang } from "../types";
import arDict from "./ar.json";
import enDict from "./en.json";

export const dictionaries = {
  ar: arDict,
  en: enDict,
} as const;

export type Dictionary = typeof enDict;

export function getDirection(locale: PreferredLang): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

export function t(locale: PreferredLang, key: string): string {
  const parts = key.split(".");
  let current: unknown = dictionaries[locale] ?? dictionaries.en;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  return typeof current === "string" ? current : key;
}
