import type { GameState } from "../../../game/types";
import { roundStats } from "./roundStats";
import { t } from "../../../i18n";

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
        <span className="strong">{t("yourRound.unseen", { count })}</span>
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
  if (bid === null) headline = t("yourRound.noBid");
  else if (won > bid) headline = t("yourRound.over", { count: won - bid });
  else if (won === bid)
    headline = tricksLeft > 0 ? t("yourRound.metAvoid") : t("yourRound.met");
  else if (bid - won > tricksLeft) headline = t("yourRound.unreachable");
  else headline = t("yourRound.needed", { count: bid - won });

  return (
    <div className="surface aside-card note">
      <h2 className="card-title">{t("yourRound.title")}</h2>
      <div className="your-round">
        <span className="stack">
          <span className="headline">{headline}</span>
          <span className="muted small">
            {bid === null
              ? t("yourRound.cardsEach", { count: state.roundNumber })
              : t("yourRound.wonOf", { won, bid })}{" "}
            · {t("yourRound.tricksLeft", { count: tricksLeft })}
          </span>
        </span>
        <span
          className="won-bid"
          aria-label={
            bid === null
              ? t("yourRound.wonAria", { won })
              : t("yourRound.wonOfAria", { won, bid })
          }
        >
          <span className="won-bid-value">
            {won}
            <span className="muted"> / {bid ?? "–"}</span>
          </span>
          <span className="eyebrow tiny">{t("yourRound.wonBid")}</span>
        </span>
      </div>
      <div className="unseen">
        <span className="eyebrow tiny">{t("yourRound.stillOut")}</span>
        <UnseenRow
          label={t("yourRound.aces")}
          count={state.unseen.aces}
          kind="ace"
        />
        <UnseenRow
          label={t("yourRound.jokers")}
          count={state.unseen.jokers}
          kind="joker"
        />
      </div>
    </div>
  );
}
