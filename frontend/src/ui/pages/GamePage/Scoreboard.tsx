import type { CSSProperties } from "react";
import type { GameState, PlayerStanding } from "../../../game/types";
import { nameFor, roundStats } from "./roundStats";
import "./scoreboard.css";
import { signed } from "../../../game/format";
import { roundPoints } from "../../../game/scoring";
import { t } from "../../../i18n";

type Status = "online" | "offline" | "bot";

const STATUS_LABEL = {
  online: "score.online",
  offline: "score.offline",
  bot: "score.bot",
} as const;

function StatusMark({ status }: { status: Status }) {
  return (
    <span
      className={`status-mark is-${status}`}
      role="img"
      aria-label={t(STATUS_LABEL[status])}
      title={t(STATUS_LABEL[status])}
    >
      {status === "bot" ? (
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          aria-hidden="true"
        >
          <rect x="1.5" y="3.5" width="9" height="7" rx="2" />
          <path d="M6 3.5V1.2" strokeLinecap="round" />
          <circle cx="4.25" cy="7" r="0.6" fill="currentColor" stroke="none" />
          <circle cx="7.75" cy="7" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      ) : (
        <span className="status-dot" />
      )}
    </span>
  );
}

function LiveChip({
  standing,
  bidding,
}: {
  standing: PlayerStanding;
  bidding: boolean;
}) {
  if (standing.bid === null || bidding) {
    return (
      <span className="round-delta is-placeholder" aria-hidden="true">
        +00
      </span>
    );
  }
  const points = roundPoints(standing.bid, standing.tricksWon);
  const text = signed(points);
  return (
    <span
      key={text}
      className={`round-delta ${points > 0 ? "is-hit" : "is-miss"}`}
      title={t("score.soFar", { points: text })}
      aria-label={t("score.soFarAria", { points: text })}
    >
      {text}
    </span>
  );
}

function firstToAct(state: GameState): {
  playerId: string | null;
  label: string;
} {
  if (state.phase === "playing" || state.phase === "trick-complete") {
    return {
      playerId: state.currentTrick.plays[0]?.playerId ?? state.turnPlayerId,
      label: t("score.leads"),
    };
  }
  if (state.phase === "bidding" || state.phase === "choosing-trump") {
    const dealer = state.players.findIndex(
      (player) => player.id === state.dealerPlayerId,
    );
    const next =
      dealer < 0
        ? undefined
        : state.players[(dealer + 1) % state.players.length];
    return { playerId: next?.id ?? null, label: t("score.bidsFirst") };
  }
  return { playerId: null, label: "" };
}

function tagFor(state: GameState, playerId: string): string {
  const tags: string[] = [];
  if (playerId === state.dealerPlayerId) tags.push(t("score.dealer"));
  const first = firstToAct(state);
  if (playerId === first.playerId) tags.push(first.label);
  return tags.join(" · ");
}

function BidBalance({ state, hidden }: { state: GameState; hidden: boolean }) {
  const { totalBid, tricksLeft } = roundStats(state);
  const diff = totalBid - state.roundNumber;
  const title =
    diff > 0
      ? t("score.overbid", { count: diff })
      : diff < 0
        ? t("score.underbid", { count: -diff })
        : t("score.matched");
  return (
    <div
      className={`sheet-foot${hidden ? " is-placeholder" : ""}`}
      aria-hidden={hidden || undefined}
    >
      <span className="stack">
        <span className="strong">{title}</span>
        <span className="muted small">
          {t("score.bidToPlay", { count: totalBid, left: tricksLeft })}
        </span>
      </span>
      <span
        className={`diff-chip${diff > 0 ? " is-over" : diff < 0 ? " is-under" : ""}`}
      >
        {signed(diff)}
      </span>
    </div>
  );
}

export function Scoreboard({ state }: { state: GameState }) {
  const { allBid } = roundStats(state);

  return (
    <div className="surface aside-card note">
      <h2 className="card-title">{t("score.title")}</h2>
      <table
        className="score-sheet"
        style={{ "--players": state.players.length } as CSSProperties}
      >
        <thead>
          <tr>
            <th scope="col">{t("score.player")}</th>
            <th scope="col">{t("score.bid")}</th>
            <th scope="col">{t("score.won")}</th>
            <th scope="col" className="num pts-col">
              {t("score.pts")}
            </th>
          </tr>
        </thead>
        <tbody>
          {state.players.map((player) => {
            const standing = state.standings[player.id];
            const isSelf = player.id === state.selfPlayerId;
            const isTurn = player.id === state.turnPlayerId;
            const status: Status = player.bot
              ? "bot"
              : player.connected
                ? "online"
                : "offline";
            const tag = tagFor(state, player.id);
            const classes = [
              isSelf && "is-self",
              isTurn && (isSelf ? "is-turn" : "is-other-turn"),
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <tr
                key={player.id}
                className={classes || undefined}
                aria-current={isTurn ? "true" : undefined}
              >
                <th scope="row">
                  <span className="player-line">
                    <StatusMark status={status} />
                    <span title={nameFor(state, player.id)}>
                      {nameFor(state, player.id)}
                    </span>
                  </span>
                  <span className="row-tag">{tag || "\u00a0"}</span>
                </th>
                <td>{standing.bid ?? "–"}</td>
                <td>{standing.tricksWon}</td>
                <td className="num">
                  <span className="pts-cell">
                    <span className="strong">{standing.score}</span>
                    <LiveChip
                      standing={standing}
                      bidding={state.phase === "bidding"}
                    />
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <BidBalance
        state={state}
        hidden={!allBid || state.phase === "round-scored"}
      />
    </div>
  );
}
