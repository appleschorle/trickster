import type { GameState } from "../../../game/types";
import { roundStats } from "./roundStats";

function UnseenRow({
  label,
  count,
  kind,
}: {
  label: string;
  count: number;
  kind: "ace" | "joker";
}) {
  return (
    <div className="unseen-row">
      <span>{label}</span>
      <span className="unseen-count">
        {Array.from({ length: count }, (_, index) => (
          <span
            key={index}
            className={`unseen-chip is-${kind}`}
            aria-hidden="true"
          />
        ))}
        <span className="strong">{count} unseen</span>
      </span>
    </div>
  );
}

export function YourRound({ state }: { state: GameState }) {
  const standing = state.standings[state.selfPlayerId];
  const { tricksLeft } = roundStats(state);
  const bid = standing.bid;
  const won = standing.tricksWon;

  let headline: string;
  if (bid === null) headline = "No bid yet";
  else if (won > bid) headline = `Over by ${won - bid}`;
  else if (won === bid)
    headline = tricksLeft > 0 ? "Bid met — avoid more tricks" : "Bid met";
  else if (bid - won > tricksLeft) headline = "Bid out of reach";
  else
    headline = `${bid - won} more ${bid - won === 1 ? "trick" : "tricks"} needed`;

  return (
    <div className="surface aside-card note">
      <h2 className="card-title">Your round</h2>
      <div className="your-round">
        <span className="stack">
          <span className="headline">{headline}</span>
          <span className="muted small">
            {bid === null
              ? `${state.roundNumber} ${state.roundNumber === 1 ? "card" : "cards"} each`
              : `Won ${won} of ${bid}`}{" "}
            · {tricksLeft} {tricksLeft === 1 ? "trick" : "tricks"} left
          </span>
        </span>
        <span
          className="won-bid"
          aria-label={
            bid === null ? `Won ${won}` : `Won ${won} of ${bid} bid tricks`
          }
        >
          <span className="won-bid-value">
            {won}
            <span className="muted"> / {bid ?? "–"}</span>
          </span>
          <span className="eyebrow tiny">Won / Bid</span>
        </span>
      </div>
      <div className="unseen">
        <span className="eyebrow tiny">Still out there</span>
        <UnseenRow label="Golden Aces" count={state.unseen.aces} kind="ace" />
        <UnseenRow label="Jokers" count={state.unseen.jokers} kind="joker" />
      </div>
    </div>
  );
}
