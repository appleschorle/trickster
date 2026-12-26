import type { Key } from "../i18n/en";

export type ReactionId = "clap" | "phew" | "cards" | "fire" | "wow" | "thumbs";

interface ReactionDef {
  id: ReactionId;
  emoji: string;
  label: Key;
}

export const REACTIONS: readonly ReactionDef[] = [
  { id: "clap", emoji: "👏", label: "reaction.clap" },
  { id: "phew", emoji: "😅", label: "reaction.phew" },
  { id: "cards", emoji: "🃏", label: "reaction.cards" },
  { id: "fire", emoji: "🔥", label: "reaction.fire" },
  { id: "wow", emoji: "😮", label: "reaction.wow" },
  { id: "thumbs", emoji: "👍", label: "reaction.thumbs" },
];

export function reactionById(id: string): ReactionDef | undefined {
  return REACTIONS.find((reaction) => reaction.id === id);
}

export interface ReactionEvent {
  seq: number;
  playerId: string;
  reaction: ReactionId;
}

const listeners = new Set<(event: ReactionEvent) => void>();

export function onReaction(
  listener: (event: ReactionEvent) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitReaction(event: ReactionEvent): void {
  if (!reactionById(event.reaction)) return;
  for (const listener of listeners) listener(event);
}
