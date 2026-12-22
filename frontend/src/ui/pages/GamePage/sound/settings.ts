import { useSyncExternalStore } from "react";

export interface SoundSettings {
  effects: boolean;
  music: boolean;
}

const STORAGE_KEY = "trickster-sound";
const DEFAULTS: SoundSettings = { effects: true, music: false };
const listeners = new Set<() => void>();

function load(): SoundSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (
      saved &&
      typeof saved.effects === "boolean" &&
      typeof saved.music === "boolean"
    ) {
      return { effects: saved.effects, music: saved.music };
    }
  } catch {
    return DEFAULTS;
  }
  return DEFAULTS;
}

function save(value: SoundSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    return;
  }
}

let settings = load();

export function soundSettings(): SoundSettings {
  return settings;
}

export function updateSoundSettings(patch: Partial<SoundSettings>): void {
  settings = { ...settings, ...patch };
  save(settings);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(subscribe, () => settings);
}
