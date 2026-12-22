import { storedValue } from "../../../storedValue";

export interface SoundSettings {
  effects: boolean;
  music: boolean;
}

const DEFAULTS: SoundSettings = { effects: true, music: false };

function parse(raw: string | null): SoundSettings {
  try {
    const saved = JSON.parse(raw ?? "null");
    if (
      typeof saved?.effects === "boolean" &&
      typeof saved?.music === "boolean"
    )
      return { effects: saved.effects, music: saved.music };
  } catch {
    return DEFAULTS;
  }
  return DEFAULTS;
}

const settings = storedValue("trickster-sound", parse, JSON.stringify);

export const soundSettings = settings.get;
export const useSoundSettings = settings.useValue;

export function updateSoundSettings(patch: Partial<SoundSettings>): void {
  settings.set({ ...settings.get(), ...patch });
}
