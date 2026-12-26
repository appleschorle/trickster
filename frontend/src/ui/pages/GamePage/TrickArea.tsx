import type { CSSProperties, ReactNode } from "react";
import { isSuit, type GameState } from "../../../game/types";
import { cardLabel } from "../../components/PlayingCard/cardLabel";
import { nameFor, roundStats } from "./roundStats";
import { AllSuitsIcon, CrownIcon, SuitIcon } from "../../components/Icons";
import { CardFace } from "../../components/PlayingCard";
import { RoundSummary } from "./RoundSummary";
import { useEnteringCards, useTrickCollection } from "./useTrickMotion";
import { t } from "../../../i18n";

function TrumpBadge({ state }: { state: GameState }) {
  const { trumpCard, trumpSuit } = state;
  const flippedSuit = trumpCard !== null && isSuit(trumpCard.kind);
  const description = trumpSuit
    ? t(`suit.${trumpSuit}`)
    : trumpCard?.kind === "Ace"
      ? t("trump.dealersChoice")
      : t("trump.none");
  const detail =
    trumpCard?.kind === "Ace"
      ? trumpSuit
        ? t("trump.dealerChose", { suit: t(`suit.${trumpSuit}`) })
        : t("trump.aceFlipped")
      : trumpCard?.kind === "Joker"
        ? t("trump.jokerFlipped")
        : trumpCard
          ? cardLabel(trumpCard)
          : t("trump.lastRound");

  return (
    <div className="trump-badge" aria-label={t("trump.aria", { description })}>
      {trumpCard ? (
        <CardFace
          card={trumpCard}
          size="sm"
          label={t("trump.cardAria", { card: cardLabel(trumpCard) })}
        />
      ) : (
        <span className="card-slot size-sm" aria-hidden="true" />
      )}
      <span className="trump-text">
        <span className="eyebrow">{t("trump.label")}</span>
        <span className="trump-name">
          {trumpSuit && !flippedSuit && <SuitIcon suit={trumpSuit} size={14} />}
          {trumpCard && flippedSuit ? cardLabel(trumpCard) : description}
        </span>
        {!flippedSuit && <span className="trump-detail">{detail}</span>}
      </span>
    </div>
  );
}

function Status({ state }: { state: GameState }) {
  const { plays, winningCardId } = state.currentTrick;
  const winner = plays.find((play) => play.card.id === winningCardId);
  const turn = state.turnPlayerId ? nameFor(state, state.turnPlayerId) : null;

  let text: React.ReactNode = null;
  if (state.phase === "round-scored") text = t("status.roundOver");
  else if (state.phase === "choosing-trump")
    text = !state.dealerPlayerId
      ? t("status.chooseTrumpDealer")
      : state.dealerPlayerId === state.selfPlayerId
        ? t("status.chooseTrumpYou")
        : t("status.chooseTrump", {
            name: nameFor(state, state.dealerPlayerId),
          });
  else if (state.phase === "bidding")
    text =
      state.turnPlayerId === state.selfPlayerId
        ? t("status.yourBid")
        : turn
          ? t("status.bidding", { name: turn })
          : t("status.biddingShort");
  else if (winner) {
    const who = nameFor(state, winner.playerId);
    const you = winner.playerId === state.selfPlayerId;
    const headline =
      state.phase === "trick-complete"
        ? you
          ? t("status.youWinTrick")
          : t("status.winsTrick", { name: who })
        : you
          ? t("status.youWinning")
          : t("status.winning", { name: who });
    text = (
      <>
        <b>{headline}</b>{" "}
        {t("status.withCard", { card: cardLabel(winner.card) })}
      </>
    );
  } else if (turn)
    text =
      state.turnPlayerId === state.selfPlayerId
        ? t("status.yourLead")
        : t("status.leads", { name: turn });

  const highlight = !!winner && state.phase !== "round-scored";
  const yourTurn = !highlight && state.turnPlayerId === state.selfPlayerId;
  return (
    <div
      className={`trick-status${highlight ? " is-winning" : ""}${yourTurn ? " is-your-turn" : ""}${text ? "" : " is-placeholder"}`}
      role="status"
    >
      {highlight && <CrownIcon />}
      <span>{text ?? "\u00a0"}</span>
    </div>
  );
}

function SeatTally({
  state,
  playerId,
}: {
  state: GameState;
  playerId: string;
}) {
  const standing = state.standings[playerId];
  const bid = standing?.bid ?? null;
  const won = standing?.tricksWon ?? 0;
  const playing =
    bid !== null &&
    state.phase !== "bidding" &&
    state.phase !== "choosing-trump";
  const tone = !playing
    ? ""
    : won === bid
      ? " is-on-target"
      : won > bid
        ? " is-over"
        : "";
  const label =
    bid === null
      ? t("tally.none")
      : playing
        ? t("tally.wonOfBidAria", { won, bid })
        : t("tally.bid", { bid });
  return (
    <span className={`seat-tally${tone}`} aria-label={label} title={label}>
      {bid === null
        ? "–"
        : playing
          ? t("tally.wonOf", { won, bid })
          : t("tally.bid", { bid })}
    </span>
  );
}

function bidText(who: string, bid: number | null, isTurn: boolean): string {
  if (bid !== null) return t("table.bidAria", { name: who, bid });
  return t(isTurn ? "table.biddingAria" : "table.yetToBid", { name: who });
}

export function TrickArea({
  state,
  action,
}: {
  state: GameState;
  action?: ReactNode;
}) {
  const { plays, winningCardId, leadSuit } = state.currentTrick;
  const { trickNumber } = roundStats(state);
  const beforeFirstTrick =
    state.phase === "bidding" || state.phase === "choosing-trump";
  const trickInProgress =
    state.phase === "playing" || state.phase === "trick-complete";
  const seats = state.players.map((player) => player.id);
  const showBids = state.phase === "bidding" && !action;
  const rowVisible = trickInProgress || showBids;
  const led = trickInProgress && plays.length > 0;
  const follow = !led
    ? ""
    : leadSuit
      ? t("table.followSuit", { suit: t(`suit.${leadSuit}`) })
      : t("table.anySuit");
  const entering = useEnteringCards(
    trickInProgress ? plays.map((play) => play.card.id) : [],
  );
  const winnerId =
    plays.find((play) => play.card.id === winningCardId)?.playerId ?? null;
  const trickKey =
    state.phase === "trick-complete" && winningCardId
      ? `${state.roundNumber}:${trickNumber}:${winningCardId}`
      : null;
  const { seatRef, offsets } = useTrickCollection(trickKey, winnerId);

  return (
    <section className="surface table-area">
      <div className="table-head">
        <span className="eyebrow">
          {state.phase === "choosing-trump"
            ? t("table.choosingTrump")
            : beforeFirstTrick
              ? t("table.bidding")
              : t("table.trick", {
                  number: trickNumber,
                  total: state.roundNumber,
                })}
        </span>
        <TrumpBadge state={state} />
      </div>

      <div className="table-center">
        <Status state={state} />
        <div className="table-stage">
          <div
            className={`trick-row${rowVisible ? "" : " is-placeholder"}`}
            aria-hidden={!rowVisible || undefined}
          >
            {seats.map((playerId) => {
              const card = plays.find(
                (play) => play.playerId === playerId,
              )?.card;
              const winning = !!card && card.id === winningCardId;
              const isTurn = rowVisible && playerId === state.turnPlayerId;
              const bid = state.standings[playerId]?.bid ?? null;
              const isSelf = playerId === state.selfPlayerId;
              const who = nameFor(state, playerId);
              const offset =
                card && !winning ? offsets?.get(playerId) : undefined;
              const cardClasses = [
                "trick-card",
                card &&
                  entering.has(card.id) &&
                  (isSelf ? "is-entering is-from-self" : "is-entering"),
                offset && "is-collected",
              ];
              const collectStyle = offset
                ? ({
                    "--collect-x": `${offset.x}px`,
                    "--collect-y": `${offset.y}px`,
                  } as CSSProperties)
                : undefined;
              const classes = [
                "trick-play",
                winning && "is-winning",
                isTurn && "is-turn",
                isSelf && "is-self",
              ];
              return (
                <div
                  key={playerId}
                  className={classes.filter(Boolean).join(" ")}
                >
                  <div className="trick-marker">
                    {winning && (
                      <span
                        className="win-marker"
                        role="img"
                        aria-label={t("table.winningTrick")}
                        title={t("table.winningTrick")}
                      >
                        <CrownIcon size={17} filled />
                      </span>
                    )}
                    {isTurn && (
                      <span className={`turn-pill${isSelf ? "" : " is-other"}`}>
                        {isSelf
                          ? t("table.yourTurn")
                          : showBids
                            ? t("table.bidding")
                            : t("table.turn")}
                      </span>
                    )}
                  </div>
                  <div
                    className="trick-seat"
                    ref={seatRef(playerId)}
                    data-seat={playerId}
                  >
                    {card ? (
                      <div
                        className={cardClasses.filter(Boolean).join(" ")}
                        style={collectStyle}
                      >
                        <CardFace
                          card={card}
                          size="lg"
                          label={t("table.cardAria", {
                            name: who,
                            card: cardLabel(card),
                          })}
                        />
                      </div>
                    ) : showBids ? (
                      <span
                        className="card-slot size-lg"
                        role="img"
                        aria-label={bidText(who, bid, isTurn)}
                      >
                        <span className="slot-bid">
                          <span className="slot-bid-value">
                            {bid ?? (isTurn ? "…" : "–")}
                          </span>
                          <span className="eyebrow tiny">{t("bid.label")}</span>
                        </span>
                      </span>
                    ) : (
                      <span
                        className="card-slot size-lg"
                        role="img"
                        aria-label={`${t(isTurn ? "table.toPlay" : "table.waiting", { name: who })}${follow}`}
                      >
                        {led && (
                          <span className="slot-lead" aria-hidden="true">
                            {leadSuit ? (
                              <SuitIcon suit={leadSuit} size={48} />
                            ) : (
                              <AllSuitsIcon size={18} />
                            )}
                          </span>
                        )}
                        {isSelf && (
                          <span className="slot-text">
                            {t("table.yourCard")}
                            <br />
                            {t("table.yourCard2")}
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                  <span className="trick-name" title={who}>
                    {who}
                  </span>
                  <SeatTally state={state} playerId={playerId} />
                </div>
              );
            })}
          </div>
          {state.phase === "round-scored" && <RoundSummary state={state} />}
          {action && <div className="table-action">{action}</div>}
        </div>
      </div>
    </section>
  );
}
