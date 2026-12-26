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
  const left = (lang: Locale, n: number) =>
    translate(lang, "yourRound.tricksLeft", { count: n });
  expect([0, 1, 2].map((n) => left("en", n))).toEqual([
    "0 tricks left",
    "1 trick left",
    "2 tricks left",
  ]);
  expect([1, 2].map((n) => left("de", n))).toEqual([
    "noch 1 Stich",
    "noch 2 Stiche",
  ]);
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
  expect(root.lang).toBe("de");
  expect(t("count.cards", { count: 2 })).toBe("2 Karten");
  setLocale("en");
  expect(t("count.cards", { count: 2 })).toBe("2 cards");
});
