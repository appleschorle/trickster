import type { GameState } from "../../../game/types";

export function RoundCounter({ state }: { state: GameState }) {
  if (state.phase === "finished")
    return <span className="round-label">Game over</span>;
  return (
    <div className="round-counter">
      <span className="round-label">Round</span>
      <span className="round-number">{state.roundNumber}</span>
      <span className="round-total">/ {state.totalRounds}</span>
      <span className="muted small round-cards">
        {state.roundNumber} {state.roundNumber === 1 ? "card" : "cards"} each
        this round
      </span>
    </div>
  );
}
