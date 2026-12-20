import type { CardType, Suit } from '../../../game/types'

export const SUIT_NAMES: Record<Suit, string> = {
  Hearts: 'Heart',
  Diamonds: 'Diamond',
  Clubs: 'Clover',
  Spades: 'Spade',
}

export function suitPlural(suit: Suit): string {
  return `${SUIT_NAMES[suit]}s`
}

export function cardLabel({ kind, rank }: CardType): string {
  if (kind === 'Ace') return 'Golden Ace'
  if (kind === 'Joker') return 'Joker'
  return `${rank} of ${suitPlural(kind)}`
}
