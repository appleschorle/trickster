import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  SUITS,
  type Card,
  type GameState,
  type Suit,
} from "../../../game/types";
import { cardLabel } from "../../components/PlayingCard/cardLabel";
import { BlockedBadge } from "../../components/Icons";
import { CardFace } from "../../components/PlayingCard";
import { setHandLayout, useHandLayout, type HandLayout } from "./handLayout";
import { CARD_RATIO, fitHand, type Arrangement, type HandFit } from "./handFit";
import { usePhoneLayout } from "./usePhoneLayout";
import "./table.css";
import { t } from "../../../i18n";

// If the server rejects a play the card must reappear, so the fade is undone after this long.
const LEAVING_FALLBACK_MS = 2000;

function suitOrder(trumpSuit: Suit | null): Suit[] {
  if (!trumpSuit) return [...SUITS];
  return [trumpSuit, ...SUITS.filter((suit) => suit !== trumpSuit)];
}

function sortHand(hand: Card[], trumpSuit: Suit | null): Card[] {
  const suits = suitOrder(trumpSuit);
  const group = ({ kind }: Card) => {
    if (kind === "Ace") return 0;
    if (kind === "Joker") return suits.length + 1;
    return suits.indexOf(kind) + 1;
  };
  return [...hand].sort(
    (a, b) =>
      group(a) - group(b) || b.rank - a.rank || a.id.localeCompare(b.id),
  );
}

function hint(state: GameState, allLegal: boolean): string {
  const lead = state.currentTrick.leadSuit;
  if (allLegal || !lead) return t("hand.anyCard");
  return t("hand.follow", { suit: t(`suit.${lead}`) });
}

function buttonText(
  isMyTurnToPlay: boolean,
  selectedLabel: string | null,
): string {
  if (isMyTurnToPlay)
    return selectedLabel
      ? t("hand.play", { card: selectedLabel })
      : t("hand.pick");
  return selectedLabel
    ? t("hand.readyWait", { card: selectedLabel })
    : t("hand.wait");
}

function LayoutIcon({ overlap }: { overlap: boolean }) {
  return (
    <svg
      width="20"
      height="16"
      viewBox="0 0 20 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      {overlap ? (
        <>
          <rect
            x="1"
            y="2"
            width="8"
            height="12"
            rx="1.5"
            fill="var(--surface)"
          />
          <rect
            x="6"
            y="2"
            width="8"
            height="12"
            rx="1.5"
            fill="var(--surface)"
          />
          <rect
            x="11"
            y="2"
            width="8"
            height="12"
            rx="1.5"
            fill="var(--surface)"
          />
        </>
      ) : (
        <>
          <rect x="1" y="2" width="5" height="12" rx="1" />
          <rect x="7.5" y="2" width="5" height="12" rx="1" />
          <rect x="14" y="2" width="5" height="12" rx="1" />
        </>
      )}
    </svg>
  );
}

function useHandFit(count: number, arrangement: Arrangement) {
  const zone = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<HandFit | null>(null);
  useLayoutEffect(() => {
    const element = zone.current!;
    const measure = () =>
      setFit(
        fitHand(element.clientWidth, element.clientHeight, count, arrangement),
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [count, arrangement]);
  const style = fit && {
    "--card-w": `${fit.cardWidth}px`,
    "--card-h": `${fit.cardWidth / CARD_RATIO}px`,
    "--step": `${fit.step}px`,
    // The spare pixel keeps rounding from wrapping the last card of a row.
    width: fit.perRow * fit.step + 1,
  };
  return { zone, style: style as CSSProperties | undefined };
}

export function Hand({
  state,
  action,
  onPlayCard,
  forcedLayout,
}: {
  state: GameState;
  action?: ReactNode;
  onPlayCard: (cardId: string) => void;
  forcedLayout?: HandLayout;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const storedLayout = useHandLayout();
  const layout = forcedLayout ?? storedLayout;
  const phone = usePhoneLayout();
  // Sized by the cards dealt, not those left, so cards keep their size all round.
  const { zone, style } = useHandFit(
    Math.max(state.roundNumber, state.hand.length),
    phone ? "fan" : layout,
  );
  const isMyTurnToPlay =
    state.phase === "playing" && state.turnPlayerId === state.selfPlayerId;
  const canSelect =
    state.phase === "playing" || state.phase === "trick-complete";
  const legal = new Set(state.legalCardIds);
  const isBlocked = (cardId: string) => isMyTurnToPlay && !legal.has(cardId);
  const selected = canSelect
    ? state.hand.find((card) => card.id === picked && !isBlocked(card.id))
    : undefined;
  const allLegal = state.hand.every((card) => legal.has(card.id));
  const cards = sortHand(state.hand, state.trumpSuit);
  const showPlayButton = canSelect && state.hand.length > 0;
  const overlap = layout === "overlap";
  const layoutLabel = overlap ? t("hand.spread") : t("hand.overlap");

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(
      () => setLeaving(null),
      LEAVING_FALLBACK_MS,
    );
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const play = (cardId: string) => {
    setPicked(null);
    setLeaving(cardId);
    onPlayCard(cardId);
  };

  return (
    <div className={`hand is-${layout}${isMyTurnToPlay ? " is-turn" : ""}`}>
      <button
        type="button"
        className="icon-button hand-layout-toggle"
        aria-pressed={overlap}
        aria-label={layoutLabel}
        title={layoutLabel}
        onClick={() => setHandLayout(overlap ? "spread" : "overlap")}
      >
        <LayoutIcon overlap={overlap} />
      </button>
      {action ?? (
        <div className="hand-head">
          {isMyTurnToPlay ? (
            <span className="turn-pill">{t("hand.yourTurn")}</span>
          ) : (
            <h2 className="card-title">{t("hand.title")}</h2>
          )}
          <span className="muted hand-hint">
            {canSelect &&
              (isMyTurnToPlay ? hint(state, allLegal) : t("hand.preselect"))}
          </span>
        </div>
      )}
      <div className="hand-row" ref={zone}>
        <div className="hand-fan" style={style}>
          {cards.map((card) => {
            const blocked = isBlocked(card.id);
            const isSelected = card.id === selected?.id;
            const isLeaving = card.id === leaving;
            const label = blocked
              ? t("hand.blocked", { card: cardLabel(card) })
              : cardLabel(card);
            return (
              <button
                key={card.id}
                type="button"
                className={`hand-card${isSelected ? " is-selected" : ""}${blocked ? " is-blocked" : ""}${isLeaving ? " is-leaving" : ""}`}
                aria-label={label}
                aria-pressed={!canSelect || blocked ? undefined : isSelected}
                title={label}
                disabled={!canSelect || blocked || isLeaving}
                onClick={() => setPicked(isSelected ? null : card.id)}
              >
                <CardFace card={card} size="hand" />
                {blocked && <BlockedBadge />}
              </button>
            );
          })}
        </div>
      </div>
      {!action && (
        <button
          type="button"
          className={`primary-button play-button${showPlayButton ? "" : " is-placeholder"}`}
          aria-hidden={!showPlayButton || undefined}
          disabled={!isMyTurnToPlay || !selected}
          onClick={() => selected && play(selected.id)}
        >
          {buttonText(isMyTurnToPlay, selected ? cardLabel(selected) : null)}
        </button>
      )}
    </div>
  );
}
