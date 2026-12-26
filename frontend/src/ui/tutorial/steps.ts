import type { GameState, Suit } from "../../game/types";
import { frame, ROUND } from "./rounds";

export type Focus =
  | "hand"
  | "blocked"
  | "action"
  | "trick"
  | "winner"
  | "bids"
  | "round"
  | "dealer"
  | "sheet"
  | "recap";

export type Action =
  | { kind: "trump"; value: Suit }
  | { kind: "bid"; value: number }
  | { kind: "play"; value: string };

export interface Step {
  title: string;
  text: string;
  state: GameState;
  focus?: Focus;
  expect?: Action;
  nudge?: string;
  after: GameState[];
}

const step = (
  title: string,
  state: GameState,
  text: string,
  extra: Partial<Step> = {},
): Step => ({ title, state, text, after: [], ...extra });

const choosing = frame(ROUND, { phase: "choosing-trump" });
const bidding = (placed: number) => frame(ROUND, { phase: "bidding", placed });
const playing = (trick: number, played: number) =>
  frame(ROUND, { phase: "playing", trick, played });
const scored = frame(ROUND, { phase: "round-scored" });

export const STEPS: Step[] = [
  step(
    "The goal",
    choosing,
    "Trickster is a trick-taking card game. Each round you predict how many tricks you will win, then try to win exactly that many.",
  ),
  step(
    "The goal",
    choosing,
    "Exact bids pay: hit your bid for 20 points plus 10 per trick. Miss it and you lose 10 per trick you were off. The score sheet keeps every player's bid, tricks won and points.",
    { focus: "sheet" },
  ),
  step(
    "Terms",
    choosing,
    "A round is one deal: everyone bids, then plays every card in hand. Round 1 has one card each, and each round adds one more. This demo jumps to round 3.",
    { focus: "round" },
  ),
  step(
    "Terms",
    choosing,
    "The 60 cards come in four suits, Hearts, Diamonds, Clubs and Spades, ranked 1 to 13. A higher rank beats a lower one of the same suit. Your hand holds three cards.",
    { focus: "hand" },
  ),
  step(
    "Terms",
    choosing,
    "Aces and Jokers have no suit. An Ace beats everything, a Joker loses to everything, and both can always be played. You hold a Joker.",
    { focus: "hand" },
  ),
  step(
    "Terms",
    choosing,
    "The dealer deals, bids last, and picks trump when an Ace is flipped. You deal this round, and the flipped card is an Ace.",
    { focus: "dealer" },
  ),
  step(
    "Trump",
    choosing,
    "Trump is the suit that beats every other suit. You choose it: pick Spades, the suit of the 6 in your hand.",
    {
      focus: "action",
      expect: { kind: "trump", value: "Spades" },
      nudge: "Pick Spades: your 6 of Spades would be a trump.",
      after: [bidding(0), bidding(1)],
    },
  ),
  step(
    "Bidding",
    bidding(2),
    "A bid is your prediction of how many tricks you will win. Ana bid 2 and Ben bid 1. Your trump 6 can win one trick and your Joker can't: bid 1.",
    {
      focus: "action",
      expect: { kind: "bid", value: 1 },
      nudge: "Try bidding 1: the trump 6 can win a trick, the Joker will lose.",
    },
  ),
  step(
    "Bidding",
    bidding(3),
    "The bids total 4 for 3 tricks. Matching totals are allowed at this table; a table can turn on “Bids can't match tricks” to forbid the dealer from matching.",
    { focus: "bids" },
  ),
  step(
    "Playing a trick",
    playing(0, 2),
    "A trick is one card from each player. Play starts after the dealer: Ana led the 10 of Hearts, so Hearts is the led suit.",
    { focus: "trick" },
  ),
  step(
    "Playing a trick",
    playing(0, 2),
    "You must follow the led suit if you can, so your 6 of Spades is blocked. Aces and Jokers can always be played. Play the 4 of Hearts.",
    {
      focus: "blocked",
      expect: { kind: "play", value: "Hearts-4" },
      nudge: "Follow suit: play the 4 of Hearts.",
    },
  ),
  step(
    "Playing a trick",
    playing(0, 3),
    "The highest card of the led suit wins: Ana's 10 of Hearts. The winner of a trick leads the next one.",
    { focus: "winner" },
  ),
  step(
    "Playing a trick",
    playing(1, 2),
    "Ana led the 9 of Clubs and Ben followed. You have no Clubs, so any card is legal. Trump beats every other suit: play your 6 of Spades.",
    {
      focus: "hand",
      expect: { kind: "play", value: "Spades-6" },
      nudge: "Play the 6 of Spades: trump beats the Clubs.",
    },
  ),
  step(
    "Playing a trick",
    playing(1, 3),
    "Your trump beat the led suit, so you win the trick and lead next.",
    { focus: "winner" },
  ),
  step(
    "Playing a trick",
    playing(2, 0),
    "Your last card is the Joker. It has no suit, so the next suited card sets the led suit. Play it.",
    {
      focus: "hand",
      expect: { kind: "play", value: "Joker-0" },
      after: [playing(2, 1), playing(2, 2)],
    },
  ),
  step(
    "Playing a trick",
    playing(2, 3),
    "Ana's Ace wins: the first Ace beats every card, even trump, and a Joker always loses.",
    { focus: "winner" },
  ),
  step(
    "Scoring",
    scored,
    "Ana bid 2 and won 2: +40. You bid 1 and won 1: +30. Ben bid 1 but won 0, one off: −10.",
    { focus: "recap" },
  ),
  step(
    "Scoring",
    scored,
    "The score sheet keeps the totals, and the highest total wins after the last round. Bid what you can win, and follow suit unless you play an Ace or Joker.",
    { focus: "sheet" },
  ),
];
