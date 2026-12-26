import { expect, it, vi } from "vitest";
import { de } from "./de";
import { en } from "./en";
import { lt } from "./lt";
import {
  detectLocale,
  isLocale,
  setLocale,
  t,
  translate,
  type Locale,
} from ".";

const root = vi.hoisted(() => {
  const documentElement = { lang: "" };
  vi.stubGlobal("document", { documentElement });
  return documentElement;
});

it("has the same keys in every locale", () => {
  expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  expect(Object.keys(lt).sort()).toEqual(Object.keys(en).sort());
});

it("keeps the same placeholders in every locale", () => {
  const placeholders = (entry: unknown) => [
    ...new Set(
      [...JSON.stringify(entry).matchAll(/\{(\w+)\}/g)].map((m) => m[1]),
    ),
  ];
  for (const [key, entry] of Object.entries(en)) {
    const expected = placeholders(entry).sort();
    for (const dictionary of [de, lt] as Record<string, unknown>[]) {
      expect([key, placeholders(dictionary[key]).sort()]).toEqual([
        key,
        expected,
      ]);
    }
  }
});

it("interpolates params", () => {
  expect(translate("en", "count.cards", { count: 3 })).toBe("3 cards");
});

it("picks plural forms per locale", () => {
  const tricks = (lang: Locale, n: number) =>
    translate(lang, "count.tricks", { count: n });
  expect([0, 1, 2].map((n) => tricks("en", n))).toEqual([
    "0 tricks",
    "1 trick",
    "2 tricks",
  ]);
  expect([1, 2].map((n) => tricks("de", n))).toEqual(["1 Stich", "2 Stiche"]);
  expect(
    [1, 2, 9, 10, 11, 20, 21, 22, 100].map((n) => tricks("lt", n)),
  ).toEqual([
    "1 kirtis",
    "2 kirčiai",
    "9 kirčiai",
    "10 kirčių",
    "11 kirčių",
    "20 kirčių",
    "21 kirtis",
    "22 kirčiai",
    "100 kirčių",
  ]);
});

it("uses the other form when a locale has no specific one", () => {
  expect(translate("lt", "count.cards", { count: 1.5 })).toBe("1.5 kortų");
});

it("detects the language from the browser preferences", () => {
  expect(detectLocale(["de-AT", "en"])).toBe("de");
  expect(detectLocale(["fr-FR", "lt-LT", "de"])).toBe("lt");
  expect(detectLocale(["fr", "ja"])).toBe("en");
  expect(detectLocale([])).toBe("en");
  expect(isLocale("lt")).toBe(true);
  expect(isLocale("xx")).toBe(false);
});

it("switches the active language and the document language", () => {
  setLocale("de");
  expect(t("count.tricks", { count: 2 })).toBe("2 Stiche");
  expect(root.lang).toBe("de");
  setLocale("en");
});
