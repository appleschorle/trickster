import { afterEach, beforeEach, expect, it, vi } from "vitest";

let store: Map<string, string>;
let dataset: Record<string, string>;

beforeEach(() => {
  store = new Map();
  dataset = {};
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
  vi.stubGlobal("document", { documentElement: { dataset } });
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("cycles light, dark, Christmas and back to light", async () => {
  const { cycleTheme } = await import("./theme");
  expect(dataset).toEqual({ theme: "light" });
  cycleTheme();
  expect(dataset).toEqual({ theme: "dark" });
  cycleTheme();
  expect(dataset).toEqual({ theme: "dark", skin: "christmas" });
  cycleTheme();
  expect(dataset).toEqual({ theme: "light" });
});

it("restores the saved Christmas theme", async () => {
  store.set("trickster-theme", "christmas");
  await import("./theme");
  expect(dataset).toEqual({ theme: "dark", skin: "christmas" });
});

it("falls back to the system theme for unknown saved values", async () => {
  store.set("trickster-theme", "easter");
  await import("./theme");
  expect(dataset).toEqual({ theme: "light" });
});
