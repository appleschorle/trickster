import type { GameState } from "./types";

export function needsMyAction(state: GameState | null): boolean {
  if (!state) return false;
  const me = state.selfPlayerId;
  if (state.phase === "choosing-trump") return state.dealerPlayerId === me;
  return (
    (state.phase === "bidding" || state.phase === "playing") &&
    state.turnPlayerId === me
  );
}
