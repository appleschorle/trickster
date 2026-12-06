import type { Card, Suit } from '../game/types'

export const SUIT_NAMES: Record<Suit, string> = {
  Hearts: 'Heart',
  Diamonds: 'Diamond',
  Clubs: 'Clover',
  Spades: 'Spade',
}

export function suitPlural(suit: Suit): string {
  return `${SUIT_NAMES[suit]}s`
}

export function cardLabel(card: Card): string {
  if (card.kind === 'Standard') return `${card.rank} of ${suitPlural(card.suit)}`
  return card.kind === 'Ace' ? 'Golden Ace' : 'Joker'
}
