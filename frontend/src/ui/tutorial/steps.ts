import { SUITS, type GameState, type Suit } from "../../game/types";
import { translate, type Locale } from "../../i18n";
import type { Key } from "../../i18n/en";
import { suited } from "../../testing/fixtures";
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
  title: Key;
  text: Key;
  state: GameState;
  focus?: Focus;
  expect?: Action;
  nudge?: Key;
  after: GameState[];
}

const step = (
  title: Key,
  state: GameState,
  text: Key,
  extra: Partial<Step> = {},
): Step => ({ title, state, text, after: [], ...extra });

const choosing = frame(ROUND, { phase: "choosing-trump" });
const bidding = (placed: number) => frame(ROUND, { phase: "bidding", placed });
const playing = (trick: number, played: number) =>
  frame(ROUND, { phase: "playing", trick, played });
const scored = frame(ROUND, { phase: "round-scored" });

export const STEPS: Step[] = [
  step("tutorial.title.goal", choosing, "tutorial.text.goal"),
  step("tutorial.title.goal", choosing, "tutorial.text.scoreSheet", {
    focus: "sheet",
  }),
  step("tutorial.title.terms", choosing, "tutorial.text.round", {
    focus: "round",
  }),
  step("tutorial.title.terms", choosing, "tutorial.text.suits", {
    focus: "hand",
  }),
  step("tutorial.title.terms", choosing, "tutorial.text.wild", {
    focus: "hand",
  }),
  step("tutorial.title.terms", choosing, "tutorial.text.dealer", {
    focus: "dealer",
  }),
  step("tutorial.title.trump", choosing, "tutorial.text.trump", {
    focus: "action",
    expect: { kind: "trump", value: "Spades" },
    nudge: "tutorial.nudge.trump",
    after: [bidding(0), bidding(1)],
  }),
  step("tutorial.title.bidding", bidding(2), "tutorial.text.bid", {
    focus: "action",
    expect: { kind: "bid", value: 1 },
    nudge: "tutorial.nudge.bid",
  }),
  step("tutorial.title.bidding", bidding(3), "tutorial.text.bidTotal", {
    focus: "bids",
  }),
  step("tutorial.title.trick", playing(0, 2), "tutorial.text.led", {
    focus: "trick",
  }),
  step("tutorial.title.trick", playing(0, 2), "tutorial.text.follow", {
    focus: "blocked",
    expect: { kind: "play", value: "Hearts-4" },
    nudge: "tutorial.nudge.follow",
  }),
  step("tutorial.title.trick", playing(0, 3), "tutorial.text.trickWon", {
    focus: "winner",
  }),
  step("tutorial.title.trick", playing(1, 2), "tutorial.text.trumpPlay", {
    focus: "hand",
    expect: { kind: "play", value: "Spades-6" },
    nudge: "tutorial.nudge.trumpPlay",
  }),
  step("tutorial.title.trick", playing(1, 3), "tutorial.text.trumpWon", {
    focus: "winner",
  }),
  step("tutorial.title.trick", playing(2, 0), "tutorial.text.joker", {
    focus: "hand",
    expect: { kind: "play", value: "Joker-0" },
    after: [playing(2, 1), playing(2, 2)],
  }),
  step("tutorial.title.trick", playing(2, 3), "tutorial.text.aceWins", {
    focus: "winner",
  }),
  step("tutorial.title.scoring", scored, "tutorial.text.recap", {
    focus: "recap",
  }),
  step("tutorial.title.scoring", scored, "tutorial.text.final", {
    focus: "sheet",
  }),
];

const CARDS = {
  h4: suited("Hearts", 4),
  h10: suited("Hearts", 10),
  c9: suited("Clubs", 9),
  s6: suited("Spades", 6),
};

export function stepText(step: Step, lang: Locale) {
  const suit = (name: Suit) => translate(lang, `suit.${name}`);
  const params: Record<string, string> = {
    option: translate(lang, "lobby.noMatchingBids"),
  };
  for (const name of SUITS) params[name.toLowerCase()] = suit(name);
  for (const [name, { kind, rank }] of Object.entries(CARDS))
    params[name] = translate(lang, "card.ofSuit", {
      rank,
      suit: suit(kind as Suit),
    });
  const text = (key: Key) => translate(lang, key, params);
  return {
    title: text(step.title),
    text: text(step.text),
    nudge: step.nudge && text(step.nudge),
  };
}
