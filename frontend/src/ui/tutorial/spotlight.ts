const JOKER = ".hand-card:has(.is-joker)";
const HEARTS = ".hand-card:has(.suit-hearts)";
const SPADES = ".hand-card:has(.suit-spades)";
const PLAY = ".play-button:enabled";

export const SPOTLIGHT = {
  sheet: [".score-sheet"],
  round: [".round-counter"],
  hand: [".hand"],
  joker: [JOKER],
  dealer: [".is-self .row-tag", ".trump-badge"],
  trump: [".table-action", SPADES],
  bid: [".table-action", SPADES, JOKER],
  bids: [".seat-tally", ".slot-bid"],
  trick: [".trick-row"],
  blocked: [".hand-card.is-blocked", HEARTS, PLAY],
  winner: [".trick-play.is-winning"],
  trumpPlay: [".trick-card", SPADES, PLAY],
  playJoker: [JOKER, PLAY],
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
