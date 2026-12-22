import { expect, it } from "vitest";
import { tabKeyTarget } from "./a11y";

it.each([
  ["ArrowRight", 0, 1],
  ["ArrowRight", 2, 0],
  ["ArrowLeft", 0, 2],
  ["ArrowLeft", 1, 0],
  ["Home", 2, 0],
  ["End", 0, 2],
  ["Enter", 1, null],
])("%s from tab %i of 3 goes to %s", (key, index, target) => {
  expect(tabKeyTarget(key, index, 3)).toBe(target);
});
