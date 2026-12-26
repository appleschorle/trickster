import { describe, expect, it } from "vitest";
import { roundPoints } from "../../game/scoring";
import { isSuit, type Card, type GameState } from "../../game/types";
import { suited } from "../../testing/fixtures";
import { TUTORIAL_STEPS, trickFrames } from "./steps";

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

const allFrames = TUTORIAL_STEPS.flatMap((step) => step.frames);
const states = allFrames.map((frame) => frame.state);

describe("trickFrames", () => {
  const frames = trickFrames(
    [
      ["p1", suited("Hearts", 9), "Ana leads"],
      ["p2", suited("Hearts", 11), "Ben goes higher", true],
      ["p0", suited("Hearts", 3), "You follow"],
    ],
    "Ben wins",
  );

  it("starts empty with the leader to play", () => {
    expect(frames[0].caption).toBe("Ana to lead");
    expect(frames[0].state.currentTrick.plays).toEqual([]);
    expect(frames[0].state.turnPlayerId).toBe("p1");
  });

  it("adds one card per frame in turn order", () => {
    const played = frames.map((frame) =>
      frame.state.currentTrick.plays.map((play) => play.playerId),
    );
    expect(played).toEqual([
      [],
      ["p1"],
      ["p1", "p2"],
      ["p1", "p2", "p0"],
      ["p1", "p2", "p0"],
    ]);
    expect(frames.map((frame) => frame.state.turnPlayerId)).toEqual([
      "p1",
      "p2",
      "p0",
      null,
      null,
    ]);
  });

  it("moves the winning card only when a play takes the lead", () => {
    expect(
      frames.map((frame) => frame.state.currentTrick.winningCardId),
    ).toEqual([null, "Hearts-9", "Hearts-11", "Hearts-11", "Hearts-11"]);
  });

  it("removes your card from the hand once you play it", () => {
    const has3 = frames.map((frame) =>
      frame.state.hand.some((card) => card.id === "Hearts-3"),
    );
    expect(has3).toEqual([true, true, true, false, false]);
  });

  it("ends with the trick complete and the outcome caption", () => {
    const end = frames[frames.length - 1];
    expect(end.state.phase).toBe("trick-complete");
    expect(end.caption).toBe("Ben wins");
  });

  it("stops at the last play when there is no outcome", () => {
    const short = trickFrames([["p1", suited("Hearts", 9), "Ana leads"]]);
    expect(short.map((frame) => frame.state.phase)).toEqual([
      "playing",
      "playing",
    ]);
    expect(short[1].state.turnPlayerId).toBe("p2");
  });
});

describe("tutorial steps", () => {
  it("has a title, text and captions for every step", () => {
    for (const step of TUTORIAL_STEPS) {
      expect(step.title).not.toBe("");
      expect(step.text).not.toBe("");
      expect(step.frames.length).toBeGreaterThan(0);
      for (const frame of step.frames) expect(frame.caption).not.toBe("");
    }
  });

  it("marks the card the rules say is winning in every frame", () => {
    const withPlays = states.filter(
      (state) => state.currentTrick.plays.length > 0,
    );
    expect(withPlays.length).toBeGreaterThan(0);
    for (const state of withPlays) {
      expect(state.currentTrick.winningCardId).toBe(expectedWinner(state).id);
    }
  });

  it("never plays a card that is still in the hand", () => {
    for (const state of states) {
      const playedIds = state.currentTrick.plays.map((play) => play.card.id);
      for (const card of state.hand) expect(playedIds).not.toContain(card.id);
    }
  });

  it("only offers legal cards that are in the hand", () => {
    for (const state of states) {
      const handIds = state.hand.map((card) => card.id);
      for (const id of state.legalCardIds) expect(handIds).toContain(id);
    }
  });

  it("blocks only the off-suit card when you must follow Hearts", () => {
    const state = states.find(
      (state) =>
        state.turnPlayerId === state.selfPlayerId &&
        state.phase === "playing" &&
        state.currentTrick.leadSuit === "Hearts",
    )!;
    const blocked = state.hand.filter(
      (card) => !state.legalCardIds.includes(card.id),
    );
    expect(blocked.map((card) => card.id)).toEqual(["Spades-4"]);
  });

  it("scores the final step with the real scoring formula", () => {
    const { state } = TUTORIAL_STEPS[TUTORIAL_STEPS.length - 1].frames[0];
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
