import { SUITS } from "../../game/types";

const inHand = (card: string) => `.hand-card:has(${card})`;
// The card to play until it is selected, then the button that plays it.
const playCard = (card: string) => [
  `${inHand(card)}:not(.is-selected)`,
  `.hand:has(.is-selected ${card}) .play-button:enabled`,
];
const SPADES_BUTTON = `.suit-options button:nth-child(${SUITS.indexOf("Spades") + 1})`;

export const SPOTLIGHT = {
  sheet: [".score-sheet"],
  round: [".round-counter"],
  hand: [".hand"],
  joker: [inHand(".is-joker")],
  dealer: [".score-sheet .is-self", ".trump-badge"],
  trump: [SPADES_BUTTON],
  bid: [".bid-stepper"],
  bids: [".trick-row"],
  trick: [".trick-row"],
  follow: playCard(".suit-hearts"),
  winner: [".trick-play.is-winning"],
  trumpPlay: playCard(".suit-spades"),
  playJoker: playCard(".is-joker"),
  recap: [".round-recap"],
};

export type Focus = keyof typeof SPOTLIGHT;

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function visibleBox(target: Box, clips: Box[]): Box | null {
  const box = clips.reduce<Box>(
    (a, b) => ({
      left: Math.max(a.left, b.left),
      top: Math.max(a.top, b.top),
      right: Math.min(a.right, b.right),
      bottom: Math.min(a.bottom, b.bottom),
    }),
    target,
  );
  return box.right - box.left >= 1 && box.bottom - box.top >= 1 ? box : null;
}
