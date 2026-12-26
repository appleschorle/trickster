import { CHAPTERS, type Beat } from "./chapters";

const TEXT_BASE_MS = 2000;
const TEXT_PER_CHAR_MS = 60;
export const TEXT_MIN_MS = 4000;
export const ACTION_MS = 2400;
export const WINNER_PAUSE_MS = 1500;

export const BEATS = CHAPTERS.flatMap((chapter, index) =>
  chapter.beats.map((beat) => ({ ...beat, chapter: index })),
);
export const CHAPTER_STARTS = CHAPTERS.map((_, index) =>
  BEATS.findIndex((beat) => beat.chapter === index),
);
export const LAST = BEATS.length - 1;

export const beatMs = ({ text, action, focus }: Beat) =>
  (action
    ? ACTION_MS
    : Math.max(TEXT_MIN_MS, TEXT_BASE_MS + text.length * TEXT_PER_CHAR_MS)) +
  (focus === "winner" ? WINNER_PAUSE_MS : 0);

export const stepBy = (index: number, delta: number) =>
  Math.min(LAST, Math.max(0, index + delta));
