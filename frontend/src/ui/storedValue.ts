import { useSyncExternalStore } from "react";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    return;
  }
}

export function storedValue<T>(
  key: string,
  parse: (raw: string | null) => T,
  serialize: (value: T) => string = String,
) {
  const listeners = new Set<() => void>();
  let value = parse(read(key));

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  return {
    get: () => value,
    set(next: T) {
      value = next;
      write(key, serialize(next));
      for (const listener of listeners) listener();
    },
    useValue: () => useSyncExternalStore(subscribe, () => value),
  };
}
