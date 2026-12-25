import { expect, it } from "vitest";
import { listNames, plural, signed } from "./format";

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

it("lists names with commas and a final and", () => {
  expect([
    listNames([]),
    listNames(["Ann"]),
    listNames(["Ann", "Bo"]),
    listNames(["Ann", "Bo", "Cy"]),
  ]).toEqual(["", "Ann", "Ann and Bo", "Ann, Bo and Cy"]);
});
