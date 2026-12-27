import { expect, it } from "vitest";
import { duration, listNames, signed } from "./format";

it("signs points with a typographic minus", () => {
  expect([signed(30), signed(0), signed(-20)]).toEqual(["+30", "0", "−20"]);
});

it("lists names with commas and a final and", () => {
  expect([
    listNames([]),
    listNames(["Ann"]),
    listNames(["Ann", "Bo"]),
    listNames(["Ann", "Bo", "Cy"]),
  ]).toEqual(["", "Ann", "Ann and Bo", "Ann, Bo and Cy"]);
});

it("formats durations as minutes and seconds, with hours when needed", () => {
  expect([0, 4_600, 372_000, 3_723_000].map(duration)).toEqual([
    "0:00",
    "0:05",
    "6:12",
    "1:02:03",
  ]);
});
