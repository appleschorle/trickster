import { storedValue } from "../../storedValue";

export type Theme = "light" | "dark";

const theme = storedValue<Theme>("trickster-theme", (raw) => {
  if (raw === "light" || raw === "dark") return raw;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
});

const apply = () => {
  document.documentElement.dataset.theme = theme.get();
};
apply();

export function toggleTheme(): void {
  theme.set(theme.get() === "dark" ? "light" : "dark");
  apply();
}

export const useTheme = theme.useValue;
