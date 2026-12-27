import { describe, expect, it } from "vitest";
import { SPOTLIGHT, visibleBox } from "./spotlightTargets";
import { STEPS } from "./steps";

const box = (left: number, top: number, right: number, bottom: number) => ({
  left,
  top,
  right,
  bottom,
});

describe("visibleBox", () => {
  it("keeps only the part inside every clipping ancestor", () => {
    expect(
      visibleBox(box(0, 0, 50, 50), [box(10, 0, 90, 90), box(0, 0, 90, 30)]),
    ).toEqual(box(10, 0, 50, 30));
  });

  it("drops a target that is scrolled out of view", () => {
    expect(visibleBox(box(100, 0, 150, 50), [box(0, 0, 100, 90)])).toBeNull();
  });
});

describe("spotlight", () => {
  it("lights one card, then only its confirm button, on card-play steps", () => {
    for (const step of STEPS.filter((step) => step.expect?.kind === "play")) {
      const [card, button, ...rest] = SPOTLIGHT[step.focus!];
      expect(card).toMatch(/^\.hand-card:has\(.+\):not\(\.is-selected\)$/);
      expect(button).toMatch(
        /^\.hand:has\(\.is-selected .+ \.play-button:enabled$/,
      );
      expect(rest).toEqual([]);
    }
  });
});
