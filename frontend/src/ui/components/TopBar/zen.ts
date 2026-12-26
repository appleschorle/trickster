import { storedValue } from "../../storedValue";

const zen = storedValue<boolean>("trickster-zen", (raw) => raw === "true");

const apply = () => {
  document.documentElement.toggleAttribute("data-zen", zen.get());
};
apply();

export function toggleZen(): void {
  zen.set(!zen.get());
  apply();
}

export const useZen = zen.useValue;
export const isZen = zen.get;
