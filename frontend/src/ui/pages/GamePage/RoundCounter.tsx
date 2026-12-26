import type { GameState } from "../../../game/types";
import { t } from "../../../i18n";

export function RoundCounter({ state }: { state: GameState }) {
  if (state.phase === "finished")
    return <span className="round-label">{t("game.over")}</span>;
  return (
    <div className="round-counter">
      <span className="round-label">{t("round.label")}</span>
      <span className="round-number">{state.roundNumber}</span>
      <span className="round-total">/ {state.totalRounds}</span>
      <span className="muted small round-cards">
        {t("round.cardsEachThisRound", { count: state.roundNumber })}
      </span>
    </div>
  );
}
