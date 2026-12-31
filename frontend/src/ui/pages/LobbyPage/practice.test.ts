import { expect, it } from "vitest";
import { practiceRequest } from "./practice";

it("practises under a default name when none is typed", () => {
  expect(practiceRequest("", 5, true)).toEqual({
    mode: "create",
    practice: true,
    playerName: "Player",
    seats: 5,
    noMatchingBids: true,
  });
});

it("keeps a typed name", () => {
  expect(practiceRequest("Ada", 3, false)).toMatchObject({
    playerName: "Ada",
  });
});
