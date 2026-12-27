import { SUITS, type GameState, type Suit } from "../../game/types";
import { translate, type Locale } from "../../i18n";
import type { Key } from "../../i18n/en";
import { suited } from "../../testing/fixtures";
import { frame, ROUND } from "./rounds";
import type { Focus } from "./spotlightTargets";

export type Action =
  | { kind: "trump"; value: Suit }
  | { kind: "bid"; value: number }
  | { kind: "play"; value: string };

export interface Step {
  text: Key;
  state: GameState;
  focus?: Focus;
  expect?: Action;
  nudge?: Key;
  after: GameState[];
}

const step = (
  state: GameState,
  text: Key,
  extra: Partial<Step> = {},
): Step => ({ state, text, after: [], ...extra });

const choosing = frame(ROUND, { phase: "choosing-trump" });
const bidding = (placed: number) => frame(ROUND, { phase: "bidding", placed });
const playing = (trick: number, played: number) =>
  frame(ROUND, { phase: "playing", trick, played });
const scored = frame(ROUND, { phase: "round-scored" });

export const STEPS: Step[] = [
  step(choosing, "tutorial.text.goal", { focus: "sheet" }),
  step(choosing, "tutorial.text.round", { focus: "round" }),
  step(choosing, "tutorial.text.suits", { focus: "hand" }),
  step(choosing, "tutorial.text.wild", { focus: "joker" }),
  step(choosing, "tutorial.text.dealer", { focus: "dealer" }),
  step(choosing, "tutorial.text.trump", {
    focus: "trump",
    expect: { kind: "trump", value: "Spades" },
    nudge: "tutorial.nudge.trump",
    after: [bidding(0), bidding(1)],
  }),
  step(bidding(2), "tutorial.text.bid", {
    focus: "bid",
    expect: { kind: "bid", value: 1 },
    nudge: "tutorial.nudge.bid",
  }),
  step(playing(0, 2), "tutorial.text.follow", {
    focus: "follow",
    expect: { kind: "play", value: "Hearts-4" },
    nudge: "tutorial.nudge.follow",
  }),
  step(playing(0, 3), "tutorial.text.trickWon", { focus: "winner" }),
  step(playing(1, 2), "tutorial.text.trumpPlay", {
    focus: "trumpPlay",
    expect: { kind: "play", value: "Spades-6" },
    nudge: "tutorial.nudge.trumpPlay",
    after: [playing(1, 3)],
  }),
  step(playing(2, 0), "tutorial.text.joker", {
    focus: "playJoker",
    expect: { kind: "play", value: "Joker-0" },
    after: [playing(2, 1), playing(2, 2)],
  }),
  step(playing(2, 3), "tutorial.text.aceWins", { focus: "winner" }),
  step(scored, "tutorial.text.recap", { focus: "recap" }),
];

const CARDS = {
  h4: suited("Hearts", 4),
  h10: suited("Hearts", 10),
  s6: suited("Spades", 6),
};

export function stepText(step: Step, lang: Locale) {
  const suit = (name: Suit) => translate(lang, `suit.${name}`);
  const params: Record<string, string> = {};
  for (const name of SUITS) params[name.toLowerCase()] = suit(name);
  for (const [name, { kind, rank }] of Object.entries(CARDS))
    params[name] = translate(lang, "card.ofSuit", {
      rank,
      suit: suit(kind as Suit),
    });
  const text = (key: Key) => translate(lang, key, params);
  return {
    text: text(step.text),
    nudge: step.nudge && text(step.nudge),
  };
}
