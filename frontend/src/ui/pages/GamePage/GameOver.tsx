import { leaveTable } from "../../../game/connection";
import type { GameState, RoundResult } from "../../../game/types";
import { nameFor } from "./roundStats";
import { CrownIcon } from "../../components/Icons";
import { ScoreRace } from "./ScoreRace";
import { ThinkingTimes } from "./ThinkingTimes";
import "./gameOver.css";
import "./whiteboard.css";
import { signed } from "../../../game/format";
import { t } from "../../../i18n";

function bestBidder(state: GameState): { names: string[]; hits: number } {
  const hits = state.players.map((player) => ({
    name: nameFor(state, player.id),
    hits: state.standings[player.id].rounds.filter(
      (round) => round.bid === round.tricksWon,
    ).length,
  }));
  const most = Math.max(...hits.map((entry) => entry.hits));
  return {
    names: hits
      .filter((entry) => entry.hits === most)
      .map((entry) => entry.name),
    hits: most,
  };
}

function StickyNote({ state }: { state: GameState }) {
  const { names, hits } = bestBidder(state);
  return (
    <aside className="sticky-note" aria-label={t("over.mostHits")}>
      <span className="magnet is-red" aria-hidden="true" />
      <span className="sticky-note-title">{t("over.mostHits")}</span>
      <span className="sticky-note-body">{names.join(" & ")}</span>
      <span className="sticky-note-detail">
        {t("over.hitsOf", { hits, count: state.totalRounds })}
      </span>
    </aside>
  );
}

function MarkerTray() {
  return (
    <div className="marker-tray" aria-hidden="true">
      <span className="marker is-black" />
      <span className="marker is-blue" />
      <span className="marker is-red" />
      <span className="marker-eraser" />
    </div>
  );
}

function RoundCell({ result }: { result: RoundResult | undefined }) {
  if (!result) return <td className="round-cell">–</td>;
  const made = result.bid === result.tricksWon;
  return (
    <td className={`round-cell ${made ? "is-made" : "is-missed"}`}>
      <span className="round-points">{signed(result.points)}</span>
      <span className="round-detail">
        {t("over.detail", { bid: result.bid, won: result.tricksWon })}
      </span>
    </td>
  );
}

export function GameOver({ state }: { state: GameState }) {
  const ranked = [...state.players].sort(
    (a, b) => state.standings[b.id].score - state.standings[a.id].score,
  );
  const best = state.standings[ranked[0].id].score;
  const winners = ranked.filter(
    (player) => state.standings[player.id].score === best,
  );
  const names = winners.map((player) => nameFor(state, player.id));
  const headline =
    names.length > 1
      ? t("over.tie", { names: names.join(" & ") })
      : names[0] === t("you")
        ? t("over.youWin")
        : t("over.wins", { name: names[0] });
  const place = (score: number) =>
    1 +
    ranked.filter((player) => state.standings[player.id].score > score).length;
  const rounds = Array.from({ length: state.totalRounds }, (_, i) => i);

  return (
    <section className="surface game-over whiteboard">
      <span className="magnet is-blue board-magnet-left" aria-hidden="true" />
      <span
        className="magnet is-yellow board-magnet-right"
        aria-hidden="true"
      />
      <StickyNote state={state} />
      <header className="game-over-head">
        <h1 className="game-over-title">{headline}</h1>
        <p className="muted">
          {t("over.summary", { points: best, count: state.totalRounds })}
        </p>
      </header>

      <ol className="final-standings">
        {ranked.map((player) => {
          const score = state.standings[player.id].score;
          const isWinner = score === best;
          const isSelf = player.id === state.selfPlayerId;
          return (
            <li
              key={player.id}
              className={`final-row${isWinner ? " is-winner" : ""}${isSelf ? " is-self" : ""}`}
            >
              <span className="final-place">{place(score)}</span>
              <span className="final-name">{nameFor(state, player.id)}</span>
              {isWinner && <CrownIcon size={18} filled />}
              <span className="final-score">{score}</span>
            </li>
          );
        })}
      </ol>

      <ScoreRace state={state} />

      <ThinkingTimes state={state} order={ranked.map((player) => player.id)} />

      <div className="round-summary">
        <h2 id="round-summary-title" className="card-title">
          {t("over.roundByRound")}
        </h2>
        <div className="round-table-wrap">
          <table className="round-table" aria-labelledby="round-summary-title">
            <thead>
              <tr>
                <th scope="col">{t("over.round")}</th>
                {ranked.map((player) => (
                  <th
                    key={player.id}
                    scope="col"
                    className={
                      player.id === state.selfPlayerId ? "is-self" : undefined
                    }
                  >
                    {nameFor(state, player.id)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rounds.map((i) => (
                <tr key={i}>
                  <th scope="row">{i + 1}</th>
                  {ranked.map((player) => (
                    <RoundCell
                      key={player.id}
                      result={state.standings[player.id].rounds[i]}
                    />
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{t("over.total")}</th>
                {ranked.map((player) => (
                  <td key={player.id}>{state.standings[player.id].score}</td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <button type="button" className="primary-button" onClick={leaveTable}>
        {t("over.back")}
      </button>
      <MarkerTray />
    </section>
  );
}
