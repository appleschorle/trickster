import type { Card, GameState } from "../../game/types";
import { ace, joker, suited } from "../../testing/fixtures";
import { frame, ROUND_1, ROUND_2, type Round } from "./rounds";

export type Focus =
  | "hand"
  | "blocked"
  | "trump"
  | "trick"
  | "lead"
  | "winner"
  | "bid"
  | "bids"
  | "round"
  | "dealer"
  | "sheet"
  | "recap";

export interface Beat {
  state: GameState;
  text: string;
  focus?: Focus;
  show?: Card[];
  action?: boolean;
}

interface Chapter {
  title: string;
  beats: Beat[];
}

const beat = (
  state: GameState,
  text: string,
  focus?: Focus,
  show?: Card[],
): Beat => ({ state, text, focus, show });

const action = (state: GameState, text: string, focus?: Focus): Beat => ({
  ...beat(state, text, focus),
  action: true,
});

const choosing = (round: Round) => frame(round, { phase: "choosing-trump" });
const bidding = (round: Round, placed: number) =>
  frame(round, { phase: "bidding", placed });
const playing = (round: Round, trick: number, played: number) =>
  frame(round, { phase: "playing", trick, played });
const scored = (round: Round) => frame(round, { phase: "round-scored" });

const deal = bidding(ROUND_1, 0);

export const CHAPTERS: Chapter[] = [
  {
    title: "The goal",
    beats: [
      beat(
        deal,
        "Trickster is a trick-taking card game. Each round you predict how many tricks you will win, then try to win exactly that many.",
      ),
      beat(
        deal,
        "Exact bids pay: hit your bid for 20 points plus 10 per trick. Miss it and you lose 10 per trick you were off.",
        "sheet",
      ),
      beat(
        deal,
        "Each round deals one more card than the last. This demo plays round 1 (one card) and round 2 (two cards).",
        "round",
      ),
    ],
  },
  {
    title: "Terms",
    beats: [
      beat(
        deal,
        "Trickster uses 60 cards: four suits of 13, plus 4 Aces and 4 Jokers. Your card is the 12 of Hearts.",
        "hand",
        [suited("Hearts", 12)],
      ),
      beat(
        deal,
        "A suit is a card's symbol: Hearts, Diamonds, Clubs or Spades.",
        undefined,
        (["Hearts", "Diamonds", "Clubs", "Spades"] as const).map((suit) =>
          suited(suit, 7),
        ),
      ),
      beat(
        deal,
        "A rank is a card's number, 1 to 13. A higher rank beats a lower one of the same suit.",
        undefined,
        [suited("Hearts", 3), suited("Hearts", 12)],
      ),
      beat(
        deal,
        "Your hand is the cards you hold. Round 1 deals one card each.",
        "hand",
      ),
      beat(
        playing(ROUND_1, 0, 1),
        "A trick is one card from each player. Ana plays first: she leads.",
        "trick",
      ),
      beat(
        playing(ROUND_1, 0, 1),
        "The leader's suit is the led suit: Hearts. The empty spots show it, and everyone must follow it if they can.",
        "lead",
      ),
      beat(
        deal,
        "After the deal one card is flipped: the 5 of Diamonds. Its suit, Diamonds, is the trump suit, which beats the other suits.",
        "trump",
      ),
      beat(
        deal,
        "Aces and Jokers have no suit. An Ace beats everything, a Joker loses to everything, and both can always be played.",
        undefined,
        [ace(0), joker(0)],
      ),
      beat(
        playing(ROUND_1, 0, 0),
        "A bid is your prediction of how many tricks you will win. It shows under each name.",
        "bids",
      ),
      beat(
        deal,
        "A round is one deal: everyone bids, then plays every card in hand. The game lasts 20 rounds with three players.",
        "round",
      ),
      beat(
        deal,
        "The dealer deals, and picks trump if an Ace is flipped. The player after the dealer bids and leads first. You deal round 1.",
        "dealer",
      ),
      beat(
        deal,
        "The score sheet lists each player's bid, tricks won and points.",
        "sheet",
      ),
    ],
  },
  {
    title: "Bidding",
    beats: [
      beat(
        bidding(ROUND_1, 0),
        "Bidding comes after the deal and trump, before any card is played. It starts with the player after the dealer: Ana.",
      ),
      action(bidding(ROUND_1, 1), "Ana bids 0 tricks.", "bids"),
      action(bidding(ROUND_1, 2), "Ben bids 1 trick.", "bids"),
      beat(
        bidding(ROUND_1, 2),
        "Your turn. Look at your hand: a lone Heart is high, but Diamonds are trump and Ben bid for the one trick. Bid 0.",
        "bid",
      ),
      beat(
        bidding(ROUND_1, 3),
        "You bid 0. The bids add up to 1, the number of tricks. This table allows that.",
        "bids",
      ),
      beat(
        bidding(ROUND_1, 3),
        "A table can turn on “Bids can't match tricks”. Then the last bidder may not make the total equal the tricks.",
      ),
    ],
  },
  {
    title: "Playing a trick",
    beats: [
      beat(
        playing(ROUND_1, 0, 0),
        "Play starts with the player after the dealer. Ana leads.",
      ),
      beat(
        playing(ROUND_1, 0, 1),
        "Ana leads the 9 of Hearts, so Hearts is the led suit.",
        "lead",
      ),
      beat(
        playing(ROUND_1, 0, 2),
        "Ben has no Hearts, so he may play any card. He plays the 2 of Diamonds, a trump.",
        "trick",
      ),
      beat(
        playing(ROUND_1, 0, 2),
        "Your turn. You hold a Heart, so you must follow suit with it.",
        "hand",
      ),
      beat(
        playing(ROUND_1, 0, 3),
        "Trump beats every card of another suit, even a 12. Ben's low trump wins the trick.",
        "winner",
      ),
    ],
  },
  {
    title: "Scoring",
    beats: [
      beat(
        scored(ROUND_1),
        "Ben bid 1 and won 1: 20 + 10 = 30 points. Ana and you bid 0 and won 0: 20 points each.",
        "recap",
      ),
      beat(
        scored(ROUND_1),
        "The score sheet keeps the running totals. Next comes round 2, with one more card.",
        "sheet",
      ),
    ],
  },
  {
    title: "Round 2",
    beats: [
      beat(
        choosing(ROUND_2),
        "Two cards each, and Ana deals. The flipped card is an Ace, so Ana chooses the trump suit.",
        "trump",
      ),
      beat(
        bidding(ROUND_2, 0),
        "Ana chose Spades. A flipped Joker would mean no trump, and the last round never has trump.",
        "trump",
      ),
      beat(
        bidding(ROUND_2, 1),
        "Ben bids 1. You hold a low Heart and a middling trump: bid 0.",
        "bid",
      ),
      beat(
        bidding(ROUND_2, 3),
        "Ana, the dealer, bids 2. The bids total 3 for 2 tricks, so someone will miss.",
        "bids",
      ),
    ],
  },
  {
    title: "More rules",
    beats: [
      beat(playing(ROUND_2, 0, 0), "Ben sits after the dealer, so he leads."),
      beat(
        playing(ROUND_2, 0, 1),
        "Ben leads the 10 of Hearts. You hold a Heart, so the 6 of Spades is blocked. Aces and Jokers are never blocked.",
        "blocked",
      ),
      action(playing(ROUND_2, 0, 2), "You follow suit with the 4 of Hearts."),
      beat(
        playing(ROUND_2, 0, 3),
        "Nobody played trump, so the highest card of the led suit wins: Ben's 10 of Hearts.",
        "winner",
      ),
      beat(
        playing(ROUND_2, 1, 0),
        "The winner of a trick leads the next one: Ben leads again.",
      ),
      beat(
        playing(ROUND_2, 1, 1),
        "Ben leads a Joker. It has no suit, so the next suited card sets the led suit.",
        "trick",
      ),
      beat(
        playing(ROUND_2, 1, 2),
        "Your last card, the 6 of Spades, is a trump and sets the led suit.",
        "trick",
      ),
      beat(
        playing(ROUND_2, 1, 3),
        "Ana plays an Ace. The first Ace wins any trick, even over trump, and a Joker always loses.",
        "winner",
      ),
    ],
  },
  {
    title: "Final scores",
    beats: [
      beat(
        scored(ROUND_2),
        "Ben bid 1 and won 1: +30. You bid 0 and won 0: +20. Ana bid 2 but won 1, one off: −10.",
        "recap",
      ),
      beat(
        scored(ROUND_2),
        "Totals: Ben 60, You 40, Ana 10. After the last round the highest total wins.",
        "sheet",
      ),
      beat(
        scored(ROUND_2),
        "Bid what you can win, follow suit unless you play an Ace or Joker, and remember that trump and Aces win.",
      ),
    ],
  },
];
