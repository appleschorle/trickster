import { expect, it, vi } from "vitest";
import { emitReaction, onReaction, reactionById } from "./reactions";

it("looks reactions up by id", () => {
  expect(reactionById("clap")?.emoji).toBe("👏");
  expect(reactionById("nope")).toBeUndefined();
  expect(reactionById("hurry")?.emoji).toBe("⏳");
  expect(reactionById("yellow")?.emoji).toBe("🟨");
});

it("delivers known reactions to listeners until they unsubscribe", () => {
  const listener = vi.fn();
  const unsubscribe = onReaction(listener);
  const event = { seq: 1, playerId: "p1", reaction: "fire" } as const;

  emitReaction(event);
  emitReaction({ ...event, reaction: "bogus" as "fire" });
  unsubscribe();
  emitReaction(event);

  expect(listener).toHaveBeenCalledTimes(1);
  expect(listener).toHaveBeenCalledWith(event);
});
