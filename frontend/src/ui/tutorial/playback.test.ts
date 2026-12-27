import { describe, expect, it } from "vitest";
import { at, LAST, perform, shownState, tick } from "./playback";
import { STEPS } from "./steps";

const indexOf = (find: (step: (typeof STEPS)[number]) => boolean) =>
  STEPS.findIndex(find);

describe("steps", () => {
  it("are few enough to stay short", () => {
    expect(STEPS.length).toBeGreaterThanOrEqual(12);
    expect(STEPS.length).toBeLessThanOrEqual(14);
  });

  it("clamp navigation and show each step's state", () => {
    expect(at(-1).index).toBe(0);
    expect(at(LAST + 1).index).toBe(LAST);
    expect(shownState(at(2))).toBe(STEPS[2].state);
  });

  it("can be played through using only the expected actions", () => {
    let position = at(0);
    while (position.index < LAST) {
      const { expect: action } = STEPS[position.index];
      if (!action) {
        position = at(position.index + 1);
        continue;
      }
      position = perform(position, action)!;
      expect(position).not.toBeNull();
      while (position.sub) position = tick(position);
    }
    expect(position.index).toBe(LAST);
  });
});

describe("perform", () => {
  it("does not advance an explanation step", () => {
    expect(perform(at(0), { kind: "bid", value: 1 })).toBeNull();
  });

  it("rejects a wrong bid but accepts the scripted one", () => {
    const bid = indexOf((step) => step.expect?.kind === "bid");
    expect(perform(at(bid), { kind: "bid", value: 0 })).toBeNull();
    expect(perform(at(bid), { kind: "bid", value: 1 })).toEqual(at(bid + 1));
  });

  it("rejects a legal card that is not the scripted one", () => {
    const play = indexOf((step) => step.expect?.value === "Hearts-4");
    expect(STEPS[play].state.legalCardIds).toContain("Joker-0");
    expect(perform(at(play), { kind: "play", value: "Joker-0" })).toBeNull();
  });

  it("leaves the blocked card unplayable", () => {
    const { state } = STEPS[indexOf((step) => step.focus === "follow")];
    expect(state.hand.map((card) => card.id)).toContain("Spades-6");
    expect(state.legalCardIds).not.toContain("Spades-6");
  });

  it("shows the won trick before moving on from the trump card", () => {
    const trump = indexOf((step) => step.expect?.value === "Spades-6");
    const position = perform(at(trump), STEPS[trump].expect!)!;
    expect(shownState(position).phase).toBe("trick-complete");
    expect(tick(position)).toEqual(at(trump + 1));
  });

  it("shows the bots' cards one by one after the player's card", () => {
    const lead = indexOf((step) => step.expect?.value === "Joker-0");
    let position = perform(at(lead), STEPS[lead].expect!)!;
    const seen = [shownState(position).currentTrick.plays.length];
    for (position = tick(position); position.sub; position = tick(position))
      seen.push(shownState(position).currentTrick.plays.length);
    expect(seen).toEqual([1, 2]);
    expect(position).toEqual(at(lead + 1));
    expect(STEPS[lead + 1].state.currentTrick.plays).toHaveLength(3);
  });
});
