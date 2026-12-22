import type { GameState, PlayerStanding } from "../../../game/types";
import { nameFor, roundStats } from "./roundStats";
import "./scoreboard.css";

type Status = "online" | "offline" | "bot";

const STATUS_LABEL: Record<Status, string> = {
  online: "Online",
  offline: "Offline",
  bot: "Bot",
};

function StatusMark({ status }: { status: Status }) {
  return (
    <span
      className={`status-mark is-${status}`}
      role="img"
      aria-label={STATUS_LABEL[status]}
      title={STATUS_LABEL[status]}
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

function formatPoints(points: number): string {
  return points >= 0 ? `+${points}` : `\u2212${-points}`;
}

function roundPoints(bid: number, tricksWon: number): number {
  return bid === tricksWon ? 20 + 10 * bid : -10 * Math.abs(bid - tricksWon);
}

function LiveChip({ standing }: { standing: PlayerStanding }) {
  if (standing.bid === null) {
    return (
      <span className="round-delta is-placeholder" aria-hidden="true">
        +00
      </span>
    );
  }
  const points = roundPoints(standing.bid, standing.tricksWon);
  const text = formatPoints(points);
  return (
    <span
      key={text}
      className={`round-delta ${points > 0 ? "is-hit" : "is-miss"}`}
      title={`This round so far: ${text}`}
      aria-label={`This round so far ${text}`}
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
      label: "leads",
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
    return { playerId: next?.id ?? null, label: "bids first" };
  }
  return { playerId: null, label: "" };
}

function tagFor(state: GameState, playerId: string): string {
  const tags: string[] = [];
  if (playerId === state.dealerPlayerId) tags.push("dealer");
  const first = firstToAct(state);
  if (playerId === first.playerId) tags.push(first.label);
  return tags.join(" · ");
}

function BidBalance({ state, hidden }: { state: GameState; hidden: boolean }) {
  const { totalBid, tricksLeft } = roundStats(state);
  const diff = totalBid - state.roundNumber;
  const title =
    diff > 0
      ? `Overbid by ${diff}`
      : diff < 0
        ? `Underbid by ${-diff}`
        : "Bids match the tricks";
  return (
    <div
      className={`sheet-foot${hidden ? " is-placeholder" : ""}`}
      aria-hidden={hidden || undefined}
    >
      <span className="stack">
        <span className="strong">{title}</span>
        <span className="muted small">
          {totalBid} {totalBid === 1 ? "trick" : "tricks"} bid · {tricksLeft} to
          play
        </span>
      </span>
      <span
        className={`diff-chip${diff > 0 ? " is-over" : diff < 0 ? " is-under" : ""}`}
      >
        {diff > 0 ? `+${diff}` : diff}
      </span>
    </div>
  );
}

export function Scoreboard({ state }: { state: GameState }) {
  const { allBid } = roundStats(state);

  return (
    <div className="surface aside-card note">
      <h2 className="card-title">Score sheet</h2>
      <table className="score-sheet">
        <thead>
          <tr>
            <th scope="col">Player</th>
            <th scope="col">Bid</th>
            <th scope="col">Won</th>
            <th scope="col" className="num pts-col">
              Pts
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
                    <span>{nameFor(state, player.id)}</span>
                  </span>
                  <span className="row-tag">{tag || "\u00a0"}</span>
                </th>
                <td>{standing.bid ?? "–"}</td>
                <td>{standing.tricksWon}</td>
                <td className="num">
                  <span className="pts-cell">
                    <span className="strong">{standing.score}</span>
                    <LiveChip standing={standing} />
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
