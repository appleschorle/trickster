import { expect, it } from "vitest";
import { roundPoints } from "./scoring";

it.each([
  [0, 0, 20],
  [3, 3, 50],
  [2, 4, -20],
  [4, 1, -30],
])("bid %i, won %i scores %i", (bid, won, points) => {
  expect(roundPoints(bid, won)).toBe(points);
});
