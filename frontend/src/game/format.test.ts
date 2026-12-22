import { expect, it } from "vitest";
import { plural, signed } from "./format";

it("signs points with a typographic minus", () => {
  expect([signed(30), signed(0), signed(-20)]).toEqual(["+30", "0", "−20"]);
});

it("pluralises counts", () => {
  expect([plural(0, "trick"), plural(1, "trick"), plural(4, "card")]).toEqual([
    "0 tricks",
    "1 trick",
    "4 cards",
  ]);
});
