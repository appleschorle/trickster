import { describe, expect, it } from "vitest";
import { CHAPTERS } from "./chapters";
import {
  ACTION_MS,
  BEATS,
  beatMs,
  CHAPTER_STARTS,
  LAST,
  stepBy,
  TEXT_MIN_MS,
  WINNER_PAUSE_MS,
} from "./playback";

describe("beat navigation", () => {
  it("steps one beat at a time and visits every beat", () => {
    const visited = [0];
    while (visited.at(-1) !== LAST) visited.push(stepBy(visited.at(-1)!, 1));
    expect(visited).toEqual(BEATS.map((_, i) => i));
  });

  it("steps back one beat at a time", () => {
    expect(stepBy(5, -1)).toBe(4);
  });

  it("stays within bounds", () => {
    expect(stepBy(0, -1)).toBe(0);
    expect(stepBy(LAST, 1)).toBe(LAST);
  });

  it("starts each chapter at its first beat", () => {
    CHAPTER_STARTS.forEach((start, i) => {
      expect(BEATS[start].chapter).toBe(i);
      expect(start === 0 || BEATS[start - 1].chapter === i - 1).toBe(true);
    });
    expect(BEATS).toHaveLength(
      CHAPTERS.reduce((sum, chapter) => sum + chapter.beats.length, 0),
    );
  });
});

describe("beatMs", () => {
  const plain = {
    ...BEATS[0],
    text: "x".repeat(10),
    action: false,
    focus: undefined,
  };

  it("gives short text the minimum", () => {
    expect(beatMs(plain)).toBe(TEXT_MIN_MS);
  });

  it("scales with text length", () => {
    expect(beatMs({ ...plain, text: "x".repeat(100) })).toBe(2000 + 100 * 60);
  });

  it("uses a fixed time for card actions", () => {
    expect(beatMs({ ...plain, action: true })).toBe(ACTION_MS);
  });

  it("pauses after the trick winner", () => {
    expect(beatMs({ ...plain, focus: "winner" })).toBe(
      TEXT_MIN_MS + WINNER_PAUSE_MS,
    );
  });
});
