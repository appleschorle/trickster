import { soundSettings } from "./settings";

const TURN_BUZZ_MS = 40;

export function buzzForTurn(): void {
  if (
    !soundSettings().effects ||
    typeof navigator === "undefined" ||
    !("vibrate" in navigator)
  )
    return;
  try {
    navigator.vibrate(TURN_BUZZ_MS);
  } catch {
    return;
  }
}
