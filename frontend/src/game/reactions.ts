export type ReactionId =
  "clap" | "phew" | "cards" | "fire" | "wow" | "hurry" | "yellow";

interface ReactionDef {
  id: ReactionId;
  emoji: string;
  label: string;
}

export const REACTIONS: readonly ReactionDef[] = [
  { id: "clap", emoji: "👏", label: "Applause" },
  { id: "phew", emoji: "😅", label: "Phew" },
  { id: "cards", emoji: "🃏", label: "Nice card" },
  { id: "fire", emoji: "🔥", label: "On fire" },
  { id: "wow", emoji: "😮", label: "Wow" },
  { id: "hurry", emoji: "⏳", label: "Hurry up" },
  { id: "yellow", emoji: "🟨", label: "Yellow card" },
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
