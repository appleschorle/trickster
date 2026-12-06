import { SUITS, type Card, type Suit } from '../game/types'

function suitOrder(trumpSuit: Suit | null): Suit[] {
  if (!trumpSuit) return [...SUITS]
  return [trumpSuit, ...SUITS.filter((suit) => suit !== trumpSuit)]
}

export function sortHand(hand: Card[], trumpSuit: Suit | null): Card[] {
  const suits = suitOrder(trumpSuit)
  const group = (card: Card) => {
    if (card.kind === 'Ace') return 0
    if (card.kind === 'Joker') return suits.length + 1
    return suits.indexOf(card.suit) + 1
  }
  const rank = (card: Card) => (card.kind === 'Standard' ? card.rank : 0)
  return [...hand].sort((a, b) => group(a) - group(b) || rank(b) - rank(a) || a.id.localeCompare(b.id))
}
