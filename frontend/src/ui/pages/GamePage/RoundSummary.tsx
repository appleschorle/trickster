import type { GameState } from "../../../game/types";
import { CrownIcon } from "../../components/Icons";
import { nameFor } from "./roundStats";

function signed(points: number): string {
  if (points > 0) return `+${points}`;
  if (points < 0) return `−${-points}`;
  return "0";
}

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
      aria-label={`Round ${state.roundNumber} results`}
    >
      {results.map(({ playerId, result }) => {
        const who = nameFor(state, playerId);
        const isSelf = playerId === state.selfPlayerId;
        const isTop = !!result && best > 0 && result.points === best;
        const made = !!result && result.bid === result.tricksWon;
        const label = result
          ? `${who}: bid ${result.bid}, won ${result.tricksWon}, ${signed(result.points)} points${isTop ? ", best this round" : ""}`
          : `${who}: no result`;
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
                className={`card-slot size-lg recap-tile${made ? " is-made" : " is-missed"}`}
                role="img"
                aria-label={label}
              >
                <span className="recap-points">
                  {result ? signed(result.points) : "–"}
                </span>
                {result && (
                  <span className="recap-detail">
                    <span>bid {result.bid}</span>
                    <span>won {result.tricksWon}</span>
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
