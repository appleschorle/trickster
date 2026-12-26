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

export interface TutorialStep {
  title: string;
  text: string;
  focus: Focus;
  state: GameState;
}

const players = makePlayers(3, (seat) => ({
  name: ["You", "Ana", "Ben"][seat],
  bot: seat > 0,
}));
const [you, ana, ben] = players.map((player) => player.id);

const heart = (rank: number) => suited("Hearts", rank);
const startingHand = [heart(3), suited("Spades", 4), ace(1), joker(1)];
const handAfterPlaying = startingHand.slice(1);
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

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: "Your hand",
    text: "Each round everyone is dealt cards: one in round 1, two in round 2, and so on. This is round 4, so you hold four.",
    focus: "hand",
    state: table({ phase: "bidding", bids: [null, null, null] }),
  },
  {
    title: "Trump",
    text: "The next card from the deck sets the trump suit, here Diamonds. An Ace lets the dealer choose it, a Joker means no trump, and the last round has none.",
    focus: "trump",
    state: table({ phase: "bidding", bids: [null, null, null] }),
  },
  {
    title: "Bid exactly",
    text: "Say how many tricks you will win, then win exactly that many. Ana and Ben bid 3 between them. This table forbids you from bidding 1, so the bids never add up to the 4 tricks.",
    focus: "bid",
    state: table({ phase: "bidding", bids: [null, 1, 2], turn: you }),
  },
  {
    title: "The first card sets the suit",
    text: "Ana leads with a Heart, so Hearts is the led suit. The empty spots show it: everyone still to play must follow it if they can.",
    focus: "lead",
    state: table({ turn: ben, plays: [[ana, led]], winning: led }),
  },
  {
    title: "Follow suit",
    text: "You have a Heart, so Spades 4 is blocked. Your Ace and Joker are never blocked, and with no Hearts you could play anything.",
    focus: "hand",
    state: table({
      turn: you,
      plays: [
        [ana, led],
        [ben, heart(7)],
      ],
      winning: led,
    }),
  },
  {
    title: "Highest of the led suit wins",
    text: "Nobody played trump, so the highest Heart takes the trick: Ben's Heart 11. You bid 0, so your low Heart was the right play.",
    focus: "winner",
    state: table({
      hand: handAfterPlaying,
      plays: [
        [ana, led],
        [ben, heart(11)],
        [you, heart(3)],
      ],
      winning: heart(11),
    }),
  },
  {
    title: "Trump beats the led suit",
    text: "Ben had no Hearts and played a Diamond. Diamonds is trump, so even a low trump beats every card of the led suit.",
    focus: "winner",
    state: table({
      hand: handAfterPlaying,
      plays: [
        [ana, led],
        [ben, suited("Diamonds", 2)],
        [you, heart(3)],
      ],
      winning: suited("Diamonds", 2),
    }),
  },
  {
    title: "Aces and Jokers",
    text: "The first Ace played wins the trick, whatever else is on the table. A Joker always loses, unless only Jokers were played.",
    focus: "winner",
    state: table({
      hand: [heart(3), suited("Spades", 4), ace(1)],
      plays: [
        [ana, led],
        [ben, ace(0)],
        [you, joker(0)],
      ],
      winning: ace(0),
    }),
  },
  {
    title: "Scoring",
    text: "Hit your bid exactly for 20 points plus 10 per trick: Ana made her 1 for 30. Miss and lose 10 per trick you were off: Ben bid 2, won 3, and loses 10. The highest total after the last round wins.",
    focus: "scores",
    state: table({
      phase: "round-scored",
      hand: [],
      tricksWon: [0, 1, 3],
      scored: true,
    }),
  },
];
