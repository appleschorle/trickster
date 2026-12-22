import { useSyncExternalStore } from "react";

export type HandLayout = "overlap" | "spread";

const STORAGE_KEY = "trickster-hand-layout";
const listeners = new Set<() => void>();

function load(): HandLayout {
  try {
    return localStorage.getItem(STORAGE_KEY) === "spread"
      ? "spread"
      : "overlap";
  } catch {
    return "overlap";
  }
}

function save(value: HandLayout): void {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    return;
  }
}

let layout = load();

export function setHandLayout(next: HandLayout): void {
  layout = next;
  save(next);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useHandLayout(): HandLayout {
  return useSyncExternalStore(subscribe, () => layout);
}
