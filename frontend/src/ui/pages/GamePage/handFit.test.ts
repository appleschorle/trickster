import { describe, expect, it } from "vitest";
import { CARD_RATIO, fitHand, type Arrangement } from "./handFit";

const ZONES = [
  [320, 104],
  [336, 150],
  [624, 170],
  [1400, 170],
  [1500, 260],
];
const COUNTS = Array.from({ length: 20 }, (_, i) => i + 1);

describe.each<Arrangement>(["overlap", "spread", "fan"])("%s hand", (kind) => {
  it.each(ZONES)("stays inside a %ix%i zone", (width, height) => {
    for (const count of COUNTS) {
      const { cardWidth, step, perRow } = fitHand(width, height, count, kind);
      const rows = Math.ceil(count / perRow);
      expect((perRow - 1) * step + cardWidth).toBeLessThanOrEqual(width + 0.01);
      expect((rows * cardWidth) / CARD_RATIO).toBeLessThanOrEqual(
        height + 0.01,
      );
      expect(step).toBeGreaterThanOrEqual(22);
    }
  });
});

it("never covers a card when spread out", () => {
  for (const count of COUNTS) {
    const { cardWidth, step } = fitHand(624, 170, count, "spread");
    expect(step).toBeGreaterThan(cardWidth);
  }
});

it("overlaps before it adds a row", () => {
  expect(fitHand(624, 170, 20, "overlap").perRow).toBe(20);
  expect(fitHand(336, 150, 20, "fan").perRow).toBe(10);
});
