import type { CSSProperties } from "react";
import { ACE_RANK, JOKER_RANK, type CardType } from "../../../game/types";
import { CardFace } from "../../components/PlayingCard";

const CARD_FAN: CardType[] = [
  { kind: "Joker", rank: JOKER_RANK },
  { kind: "Clubs", rank: 7 },
  { kind: "Diamonds", rank: 7 },
  { kind: "Hearts", rank: 7 },
  { kind: "Spades", rank: 7 },
  { kind: "Ace", rank: ACE_RANK },
];

const MIDDLE = (CARD_FAN.length - 1) / 2;

export function CardFan() {
  return (
    <div className="card-fan" aria-hidden="true">
      {CARD_FAN.map((card, index) => (
        <span
          key={card.kind}
          style={{ "--fan": index - MIDDLE } as CSSProperties}
        >
          <CardFace card={card} size="sm" corners={false} />
        </span>
      ))}
    </div>
  );
}
