import { expect, it, vi } from "vitest";
import { de } from "./de";
import { en } from "./en";
import { lt } from "./lt";
import {
  detectLocale,
  hasKey,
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

it("translates every error code the server can send", () => {
  const sources = Object.entries(
    import.meta.glob<string>("../../../backend/internal/**/*.go", {
      query: "?raw",
      import: "default",
      eager: true,
    }),
  )
    .filter(([path]) => !path.endsWith("_test.go"))
    .map(([, source]) => source)
    .join("\n");
  const codes = new Set(
    [...sources.matchAll(/(?:newError|writeError)\("(\w+)"/g)].map((m) => m[1]),
  );
  expect(codes.size).toBeGreaterThan(30);
  for (const code of codes) expect(hasKey(`error.${code}`)).toBe(true);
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
  expect([1, 2, 9, 10, 11, 20, 21, 22, 100].map((n) => left("lt", n))).toEqual([
    "liko 1 kirtis",
    "liko 2 kirčiai",
    "liko 9 kirčiai",
    "liko 10 kirčių",
    "liko 11 kirčių",
    "liko 20 kirčių",
    "liko 21 kirtis",
    "liko 22 kirčiai",
    "liko 100 kirčių",
  ]);
});

it("uses the other form when a locale has no specific one", () => {
  expect(translate("lt", "count.cards", { count: 1.5 })).toBe("1.5 kortų");
  expect(translate("de", "race.changed", { count: 1 })).toBe(
    "Die Führung wechselte 1 Mal",
  );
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
