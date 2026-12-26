import type { Card, GamePhase, GameState } from "../../game/types";
import {
  ace,
  baseState,
  joker,
  legalCards,
  makePlayers,
  makeStandings,
  result,
  suited,
} from "../../testing/fixtures";

export type Focus = "hand" | "trump" | "bid" | "lead" | "winner" | "scores";

export interface Frame {
  caption: string;
  state: GameState;
}

export interface TutorialStep {
  title: string;
  text: string;
  focus: Focus;
  demo: "table" | "hand" | "both";
  frames: Frame[];
}

const players = makePlayers(3, (seat) => ({
  name: ["You", "Ana", "Ben"][seat],
  bot: seat > 0,
}));
const [you, ana, ben] = players.map((player) => player.id);

const heart = (rank: number) => suited("Hearts", rank);
const startingHand = [heart(3), suited("Spades", 4), ace(1), joker(1)];
const led = heart(9);

interface Table {
  phase?: GamePhase;
  hand?: Card[];
  turn?: string | null;
  plays?: [string, Card][];
  winning?: Card;
  bids?: (number | null)[];
  tricksWon?: number[];
  scored?: boolean;
}

function table({
  phase = "playing",
  hand = startingHand,
  turn = null,
  plays = [],
  winning,
  bids = [0, 1, 2],
  tricksWon = [0, 0, 0],
  scored = false,
}: Table): GameState {
  const leadSuit = plays.length > 0 ? "Hearts" : null;
  const mustFollow = turn === you && phase === "playing";
  return baseState({
    phase,
    players,
    standings: makeStandings(players, (seat) => ({
      bid: bids[seat],
      tricksWon: tricksWon[seat],
      rounds: scored ? [result(bids[seat] ?? 0, tricksWon[seat])] : [],
    })),
    roundNumber: 4,
    trumpCard: suited("Diamonds", 5),
    trumpSuit: "Diamonds",
    turnPlayerId: turn,
    dealerPlayerId: you,
    hand,
    legalCardIds: (mustFollow ? legalCards(hand, leadSuit) : hand).map(
      (card) => card.id,
    ),
    currentTrick: {
      leadSuit,
      plays: plays.map(([playerId, card]) => ({ playerId, card })),
      winningCardId: winning?.id ?? null,
    },
    noMatchingBids: true,
    forbiddenBid: phase === "bidding" ? 1 : null,
  });
}

type Play = [playerId: string, card: Card, caption: string, takesLead?: true];

const seatOf = (playerId: string) =>
  players.findIndex((player) => player.id === playerId);

export function trickFrames(plays: Play[], outcome?: string): Frame[] {
  let winning = plays[0][1];
  const played = plays.map(([by, card, caption, takesLead], index): Frame => {
    if (takesLead) winning = card;
    const onTable = plays.slice(0, index + 1);
    return {
      caption,
      state: table({
        hand: startingHand.filter(
          (held) => !onTable.some(([, c]) => c.id === held.id),
        ),
        turn:
          onTable.length < players.length
            ? players[(seatOf(by) + 1) % players.length].id
            : null,
        plays: onTable.map(([playerId, c]) => [playerId, c]),
        winning,
      }),
    };
  });
  const start: Frame = {
    caption: `${players[seatOf(plays[0][0])].name} to lead`,
    state: table({ turn: plays[0][0] }),
  };
  if (!outcome) return [start, ...played];
  const last = played[played.length - 1].state;
  return [
    start,
    ...played,
    { caption: outcome, state: { ...last, phase: "trick-complete" } },
  ];
}

const still = (caption: string, state: GameState): Frame[] => [
  { caption, state },
];

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: "Your hand",
    text: "Each round deals one more card than the last: one in round 1, two in round 2, and so on. This is round 4, so you hold four.",
    focus: "hand",
    demo: "hand",
    frames: still(
      "Round 4: four cards each",
      table({ phase: "bidding", bids: [null, null, null] }),
    ),
  },
  {
    title: "Trump",
    text: "The next card from the deck sets the trump suit. An Ace lets the dealer choose it, a Joker means no trump, and the last round has none.",
    focus: "trump",
    demo: "table",
    frames: still(
      "Trump is Diamonds",
      table({ phase: "bidding", bids: [null, null, null] }),
    ),
  },
  {
    title: "Bid exactly",
    text: "Say how many tricks you will win, then win exactly that many. At this table the bids may not add up to the 4 tricks.",
    focus: "bid",
    demo: "table",
    frames: still(
      "Ana and Ben bid 3, so you can't bid 1",
      table({ phase: "bidding", bids: [null, 1, 2], turn: you }),
    ),
  },
  {
    title: "The first card sets the suit",
    text: "The first card played sets the led suit. The empty spots show it: everyone still to play must follow it if they can.",
    focus: "lead",
    demo: "table",
    frames: trickFrames([[ana, led, "Ana leads Hearts"]]),
  },
  {
    title: "Follow suit",
    text: "You have a Heart, so Spades 4 is blocked. Your Ace and Joker are never blocked, and with no Hearts you could play anything.",
    focus: "hand",
    demo: "both",
    frames: trickFrames([
      [ana, led, "Ana leads Hearts"],
      [ben, heart(7), "Your turn: you must follow Hearts"],
    ]),
  },
  {
    title: "Highest of the led suit wins",
    text: "Nobody played trump, so the highest Heart takes the trick. You bid 0, so your low Heart was the right play.",
    focus: "winner",
    demo: "table",
    frames: trickFrames(
      [
        [ana, led, "Ana leads Hearts"],
        [ben, heart(11), "Ben plays a higher Heart", true],
        [you, heart(3), "You play a low Heart"],
      ],
      "Ben's 11 of Hearts wins",
    ),
  },
  {
    title: "Trump beats the led suit",
    text: "Ben has no Hearts and plays a Diamond. Diamonds is trump, so even a low trump beats every card of the led suit.",
    focus: "winner",
    demo: "table",
    frames: trickFrames(
      [
        [ana, led, "Ana leads Hearts"],
        [ben, suited("Diamonds", 2), "Ben has no Hearts and trumps", true],
        [you, heart(3), "You follow Hearts"],
      ],
      "Trump beats the lead: Ben wins",
    ),
  },
  {
    title: "Aces and Jokers",
    text: "The first Ace played wins the trick, whatever else is on the table. A Joker always loses, unless only Jokers were played.",
    focus: "winner",
    demo: "table",
    frames: trickFrames(
      [
        [ana, led, "Ana leads Hearts"],
        [ben, ace(0), "Ben plays an Ace", true],
        [you, joker(0), "You play a Joker"],
      ],
      "The first Ace wins",
    ),
  },
  {
    title: "Scoring",
    text: "Hit your bid exactly for 20 points plus 10 per trick. Miss it and lose 10 per trick you were off. The highest total after the last round wins.",
    focus: "scores",
    demo: "table",
    frames: still(
      "Ana made her bid: +30. Ben missed: −10",
      table({
        phase: "round-scored",
        hand: [],
        tricksWon: [0, 1, 3],
        scored: true,
      }),
    ),
  },
];
