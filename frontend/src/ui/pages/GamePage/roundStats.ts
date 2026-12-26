import type { GameState } from "../../../game/types";
import { t } from "../../../i18n";

interface RoundStats {
  tricksPlayed: number;
  tricksLeft: number;
  trickNumber: number;
  totalBid: number;
  allBid: boolean;
}

export function roundStats(state: GameState): RoundStats {
  const standings = Object.values(state.standings);
  const tricksPlayed = standings.reduce(
    (sum, standing) => sum + standing.tricksWon,
    0,
  );
  const trickNumber =
    state.phase === "trick-complete" || state.phase === "round-scored"
      ? tricksPlayed
      : tricksPlayed + 1;
  return {
    tricksPlayed,
    tricksLeft: state.roundNumber - tricksPlayed,
    trickNumber: Math.max(1, Math.min(state.roundNumber, trickNumber)),
    totalBid: standings.reduce((sum, standing) => sum + (standing.bid ?? 0), 0),
    allBid: standings.every((standing) => standing.bid !== null),
  };
}

export function nameFor(state: GameState, playerId: string): string {
  if (playerId === state.selfPlayerId) return t("you");
  return (
    state.players.find((player) => player.id === playerId)?.name ?? t("someone")
  );
}
