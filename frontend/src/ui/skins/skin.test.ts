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
  vi.stubGlobal("document", { documentElement: { dataset } });
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("defaults to classic and sets data-skin", async () => {
  const { getSkin } = await import("./skin");
  expect(getSkin()).toBe("classic");
  expect(dataset.skin).toBe("classic");
});

it("ignores unknown stored values", async () => {
  store.set("trickster-skin", "easter");
  const { getSkin } = await import("./skin");
  expect(getSkin()).toBe("classic");
});

it("persists the chosen skin and applies it", async () => {
  const first = await import("./skin");
  first.setSkin("christmas");
  expect(dataset.skin).toBe("christmas");
  expect(store.get("trickster-skin")).toBe("christmas");

  vi.resetModules();
  dataset.skin = "";
  const second = await import("./skin");
  expect(second.getSkin()).toBe("christmas");
  expect(dataset.skin).toBe("christmas");
});
