import { STEPS, type Action } from "./steps";

export interface Position {
  index: number;
  sub: number;
}

export const LAST = STEPS.length - 1;

export const at = (index: number): Position => ({
  index: Math.min(LAST, Math.max(0, index)),
  sub: 0,
});

export const shownState = ({ index, sub }: Position) =>
  sub ? STEPS[index].after[sub - 1] : STEPS[index].state;

export function perform({ index }: Position, action: Action): Position | null {
  const { expect, after } = STEPS[index];
  if (expect?.kind !== action.kind || expect.value !== action.value)
    return null;
  return after.length ? { index, sub: 1 } : at(index + 1);
}

export const tick = ({ index, sub }: Position): Position =>
  sub < STEPS[index].after.length ? { index, sub: sub + 1 } : at(index + 1);
