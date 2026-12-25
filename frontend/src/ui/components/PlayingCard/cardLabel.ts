import type { CardType } from "../../../game/types";

export function cardLabel({ kind, rank }: CardType): string {
  if (kind === "Ace" || kind === "Joker") return kind;
  return `${rank} of ${kind}`;
}
