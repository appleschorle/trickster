import { storedValue } from "../ui/storedValue";
import { de } from "./de";
import { en, type Dictionary, type Key } from "./en";
import { lt } from "./lt";

export const LOCALE_NAMES = {
  en: "English",
  de: "Deutsch",
  lt: "Lietuvių",
} as const;

export type Locale = keyof typeof LOCALE_NAMES;

export const LOCALES = Object.keys(LOCALE_NAMES) as Locale[];

const DICTIONARIES: Record<Locale, Dictionary> = { en, de, lt };

export const hasKey = (key: string): key is Key => key in en;

export function isLocale(value: string | null): value is Locale {
  return LOCALES.some((locale) => locale === value);
}

export function detectLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const base = language.toLowerCase().split("-")[0];
    if (isLocale(base)) return base;
  }
  return "en";
}

const language = storedValue<Locale>("trickster-language", (raw) =>
  isLocale(raw) ? raw : detectLocale(navigator.languages),
);

const apply = () => {
  if (typeof document !== "undefined")
    document.documentElement.lang = language.get();
};
apply();

export function setLocale(locale: Locale): void {
  language.set(locale);
  apply();
}

export const useLocale = language.useValue;

type Params = Record<string, string | number>;

export function translate(lang: Locale, key: Key, params: Params = {}): string {
  const entry = DICTIONARIES[lang][key] ?? en[key];
  const template =
    typeof entry === "string"
      ? entry
      : (entry[new Intl.PluralRules(lang).select(Number(params.count))] ??
        entry.other);
  return template.replace(/\{(\w+)\}/g, (_, name) => String(params[name]));
}

export const t = (key: Key, params?: Params) =>
  translate(language.get(), key, params);
