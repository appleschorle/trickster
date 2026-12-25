import { describe, expect, it } from "vitest";
import { baseState } from "../testing/fixtures";
import { needsMyAction } from "./turn";

describe("needsMyAction", () => {
  it("is false without a game", () => {
    expect(needsMyAction(null)).toBe(false);
  });

  it("asks the dealer to choose trump", () => {
    const state = baseState({ phase: "choosing-trump", dealerPlayerId: "p0" });
    expect(needsMyAction(state)).toBe(true);
    expect(needsMyAction({ ...state, dealerPlayerId: "p1" })).toBe(false);
  });

  it.each(["bidding", "playing"] as const)(
    "follows the turn in %s",
    (phase) => {
      const state = baseState({ phase, turnPlayerId: "p0" });
      expect(needsMyAction(state)).toBe(true);
      expect(needsMyAction({ ...state, turnPlayerId: "p1" })).toBe(false);
    },
  );

  it("ignores a stale turn between tricks", () => {
    expect(
      needsMyAction(baseState({ phase: "trick-complete", turnPlayerId: "p0" })),
    ).toBe(false);
  });
});
