import { describe, expect, it } from "vitest";
import { roundPoints } from "../../game/scoring";
import { isSuit, type Card, type GameState } from "../../game/types";
import { TUTORIAL_STEPS } from "./steps";

function expectedWinner(state: GameState): Card {
  const { plays, leadSuit } = state.currentTrick;
  const cards = plays.map((play) => play.card);
  const firstAce = cards.find((card) => card.kind === "Ace");
  if (firstAce) return firstAce;
  const suited = cards.filter((card) => isSuit(card.kind));
  if (suited.length === 0) return cards[0];
  const trumps = suited.filter((card) => card.kind === state.trumpSuit);
  const pool =
    trumps.length > 0
      ? trumps
      : suited.filter((card) => card.kind === leadSuit);
  return pool.reduce((best, card) => (card.rank > best.rank ? card : best));
}

describe("tutorial steps", () => {
  it("has a title and text for every step", () => {
    for (const step of TUTORIAL_STEPS) {
      expect(step.title).not.toBe("");
      expect(step.text).not.toBe("");
    }
  });

  it("marks the card the rules say wins a full trick", () => {
    const fullTricks = TUTORIAL_STEPS.filter(
      (step) => step.state.currentTrick.plays.length === 3,
    );
    expect(fullTricks.length).toBeGreaterThan(0);
    for (const { state } of fullTricks) {
      expect(state.currentTrick.winningCardId).toBe(expectedWinner(state).id);
    }
  });

  it("never plays a card that is still in the hand", () => {
    for (const { state } of TUTORIAL_STEPS) {
      const playedIds = state.currentTrick.plays.map((play) => play.card.id);
      for (const card of state.hand) expect(playedIds).not.toContain(card.id);
    }
  });

  it("only offers legal cards that are in the hand", () => {
    for (const { state } of TUTORIAL_STEPS) {
      const handIds = state.hand.map((card) => card.id);
      for (const id of state.legalCardIds) expect(handIds).toContain(id);
    }
  });

  it("blocks only the off-suit card when you must follow Hearts", () => {
    const { state } = TUTORIAL_STEPS.find(
      (step) =>
        step.state.turnPlayerId === step.state.selfPlayerId &&
        step.state.phase === "playing",
    )!;
    const blocked = state.hand.filter(
      (card) => !state.legalCardIds.includes(card.id),
    );
    expect(blocked.map((card) => card.id)).toEqual(["Spades-4"]);
  });

  it("scores the final step with the real scoring formula", () => {
    const { state } = TUTORIAL_STEPS[TUTORIAL_STEPS.length - 1];
    for (const standing of Object.values(state.standings)) {
      const round = standing.rounds[0];
      expect(round.points).toBe(roundPoints(round.bid, round.tricksWon));
    }
    const tricks = Object.values(state.standings).reduce(
      (sum, standing) => sum + standing.tricksWon,
      0,
    );
    expect(tricks).toBe(state.roundNumber);
  });
});
