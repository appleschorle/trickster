import { storedValue } from "../../storedValue";

export const THEMES = ["light", "dark", "christmas"] as const;
export type Theme = (typeof THEMES)[number];

const theme = storedValue<Theme>("trickster-theme", (raw) => {
  const known = THEMES.find((name) => name === raw);
  if (known) return known;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
});

// Christmas is a skin on top of the dark theme, so both attributes are set.
const apply = () => {
  const { dataset } = document.documentElement;
  dataset.theme = theme.get() === "light" ? "light" : "dark";
  if (theme.get() === "christmas") dataset.skin = "christmas";
  else delete dataset.skin;
};
apply();

export function nextTheme(current: Theme): Theme {
  return THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];
}

export function cycleTheme(): void {
  theme.set(nextTheme(theme.get()));
  apply();
}

export const useTheme = theme.useValue;
