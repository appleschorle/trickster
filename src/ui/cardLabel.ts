import type { Card } from '../game/types'

export const SUIT_SYMBOLS: Record<string, string> = {
  Hearts: '♥',
  Diamonds: '♦',
  Clubs: '♣',
  Spades: '♠',
}

export function cardLabel(card: Card): string {
  if (card.kind === 'Standard') return `${card.rank} of ${card.suit}`
  return card.kind
}
