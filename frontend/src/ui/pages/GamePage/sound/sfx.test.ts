import { expect, it } from "vitest";
import { sfxFile } from "./sfx";

it("picks a variant by the random roll", () => {
  expect(sfxFile("place", () => 0)).toBe("place-1.mp3");
  expect(sfxFile("place", () => 0.999)).toBe("place-4.mp3");
  expect(sfxFile("shove", () => 0.5)).toBe("shove-2.mp3");
});

it("always uses the only variant of a single-variant cue", () => {
  expect(sfxFile("handle", () => 0.999)).toBe("handle-1.mp3");
});
