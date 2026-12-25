import { expect, it } from "vitest";
import { ace, joker, suited } from "../../../testing/fixtures";
import { cardLabel } from "./cardLabel";

it("names standard and special cards", () => {
  expect(cardLabel(suited("Hearts", 12))).toBe("12 of Hearts");
  expect(cardLabel(ace(0))).toBe("Ace");
  expect(cardLabel(joker(3))).toBe("Joker");
});
