import { afterEach, expect, it, vi } from "vitest";
import { storedValue } from "./storedValue";

afterEach(() => {
  vi.unstubAllGlobals();
});

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

it("reads, writes and serialises through localStorage", () => {
  const storage = fakeStorage({ k: '{"n":2}' });
  vi.stubGlobal("localStorage", storage);
  const store = storedValue<{ n: number }>(
    "k",
    (raw) => (raw ? JSON.parse(raw) : { n: 0 }),
    JSON.stringify,
  );

  expect(store.get()).toEqual({ n: 2 });
  store.set({ n: 3 });
  expect(store.get()).toEqual({ n: 3 });
  expect(storage.data.get("k")).toBe('{"n":3}');
});

it("falls back to the parsed default when storage is unavailable", () => {
  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  });
  const store = storedValue("k", (raw) => raw ?? "default");

  expect(store.get()).toBe("default");
  store.set("changed");
  expect(store.get()).toBe("changed");
});
