import type { Card } from '../game/types'

export function cardLabel(card: Card): string {
  if (card.kind === 'Standard') return `${card.rank} of ${card.suit}`
  return card.kind
}
