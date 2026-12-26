import { storedValue } from "../storedValue";

export const SKINS = ["classic", "christmas"] as const;
export type Skin = (typeof SKINS)[number];

const skin = storedValue<Skin>(
  "trickster-skin",
  (raw) => SKINS.find((known) => known === raw) ?? "classic",
);

const apply = () => {
  document.documentElement.dataset.skin = skin.get();
};
apply();

export function setSkin(next: Skin): void {
  skin.set(next);
  apply();
}

export const useSkin = skin.useValue;
export const getSkin = skin.get;
