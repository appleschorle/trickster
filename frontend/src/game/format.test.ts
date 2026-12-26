import { expect, it } from "vitest";
import { listNames, signed } from "./format";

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
