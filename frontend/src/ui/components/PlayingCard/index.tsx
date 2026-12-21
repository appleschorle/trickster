import {
  SUITS,
  isSuit,
  type Card,
  type CardType,
  type Suit,
} from "../../../game/types";
import { cardLabel } from "./cardLabel";
import { JOKER_PATH, STAR_PATH, SUIT_PATHS } from "./cardPaths";
import "./cardBack.css";

export type CardSize = "xs" | "sm" | "md" | "lg";

function kindClass({ kind }: CardType): string {
  if (kind === "Ace") return "is-ace";
  if (kind === "Joker") return "is-joker";
  return `suit-${kind.toLowerCase()}`;
}

function corner({ kind, rank }: CardType): string {
  if (kind === "Ace") return "A";
  if (kind === "Joker") return "J";
  return String(rank);
}

function symbol({ kind }: CardType): string {
  if (kind === "Ace") return STAR_PATH;
  if (kind === "Joker") return JOKER_PATH;
  return SUIT_PATHS[kind];
}

// Relies on the server's special-card ids ("Ace-0".."Ace-3", "Joker-0".."Joker-3", see backend domain/deck.go).
function tintOf(card: CardType & { id?: string }): Suit | null {
  if (isSuit(card.kind) || !card.id) return null;
  return SUITS[Number(card.id.split("-").at(-1))] ?? null;
}

export function CardFace({
  card,
  size = "md",
  corners = true,
}: {
  card: CardType & { id?: string };
  size?: CardSize;
  corners?: boolean;
}) {
  const tint = tintOf(card);
  return (
    <span
      className={`playing-card size-${size} ${kindClass(card)}${tint ? ` has-tint tint-${tint.toLowerCase()}` : ""}`}
    >
      {corners && (
        <>
          <span className="card-corner is-top">{corner(card)}</span>
          <span className="card-corner is-bottom">{corner(card)}</span>
        </>
      )}
      <svg className="card-symbol" viewBox="0 0 24 24" aria-hidden="true">
        <path d={symbol(card)} />
      </svg>
    </span>
  );
}

export function CardBack({ size = "sm" }: { size?: CardSize }) {
  return (
    <span className={`playing-card card-back size-${size}`} aria-hidden="true">
      <svg className="card-back-medallion" viewBox="0 0 24 24">
        <path d={STAR_PATH} />
      </svg>
    </span>
  );
}

export function PlayingCard({
  card,
  size,
  label,
}: {
  card: Card;
  size?: CardSize;
  label?: string;
}) {
  const text = label ?? cardLabel(card);
  return (
    <span role="img" aria-label={text} title={text} className="card-holder">
      <CardFace card={card} size={size} />
    </span>
  );
}
