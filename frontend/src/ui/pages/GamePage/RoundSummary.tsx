import type { GameState } from "../../../game/types";
import { CrownIcon } from "../../components/Icons";
import { nameFor } from "./roundStats";
import { signed } from "../../../game/format";
import { t } from "../../../i18n";

export function RoundSummary({ state }: { state: GameState }) {
  const results = state.players.map((player) => ({
    playerId: player.id,
    result: state.standings[player.id]?.rounds.at(-1) ?? null,
  }));
  const best = Math.max(
    ...results.map(({ result }) => result?.points ?? -Infinity),
  );

  return (
    <ol
      className="trick-row round-recap"
      aria-label={t("summary.aria", { round: state.roundNumber })}
    >
      {results.map(({ playerId, result }) => {
        const who = nameFor(state, playerId);
        const isSelf = playerId === state.selfPlayerId;
        const isTop = !!result && best > 0 && result.points === best;
        const made = !!result && result.bid === result.tricksWon;
        const label = result
          ? t(isTop ? "summary.labelBest" : "summary.label", {
              name: who,
              bid: result.bid,
              won: result.tricksWon,
              points: signed(result.points),
            })
          : t("summary.none", { name: who });
        const classes = ["trick-play", isSelf && "is-self", isTop && "is-top"];
        return (
          <li key={playerId} className={classes.filter(Boolean).join(" ")}>
            <div className="trick-marker">
              {isTop && (
                <span className="win-marker" aria-hidden="true">
                  <CrownIcon size={17} filled />
                </span>
              )}
            </div>
            <div className="trick-seat">
              <span
                className={`card-slot size-table recap-tile${made ? " is-made" : " is-missed"}`}
                role="img"
                aria-label={label}
              >
                <span className="recap-points">
                  {result ? signed(result.points) : "–"}
                </span>
                {result && (
                  <span className="recap-detail">
                    <span>{t("summary.bid", { bid: result.bid })}</span>
                    <span>{t("summary.won", { won: result.tricksWon })}</span>
                  </span>
                )}
              </span>
            </div>
            <span className="trick-name" aria-hidden="true">
              {who}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
