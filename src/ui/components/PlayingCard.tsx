import type { Card } from '../../game/types'

function cardLabel(card: Card): string {
  if (card.kind === 'Standard') return `${card.rank} of ${card.suit}`
  return card.kind
}

const SUIT_SYMBOLS: Record<string, string> = {
  Hearts: '♥',
  Diamonds: '♦',
  Clubs: '♣',
  Spades: '♠',
}

const RED_SUITS = new Set(['Hearts', 'Diamonds'])

interface PlayingCardProps {
  card: Card
  onClick?: () => void
  disabled?: boolean
}

export function PlayingCard({ card, onClick, disabled }: PlayingCardProps) {
  const colorClass =
    card.kind === 'Wizard' ? 'is-wizard' : card.kind === 'Jester' ? 'is-jester' : RED_SUITS.has(card.suit) ? 'is-red' : 'is-black'

  return (
    <button
      type="button"
      className={`playing-card ${colorClass}`}
      onClick={onClick}
      disabled={disabled || !onClick}
      aria-label={cardLabel(card)}
      title={cardLabel(card)}
    >
      {card.kind === 'Standard' ? (
        <>
          <span>{card.rank}</span>
          <span className="card-suit">{SUIT_SYMBOLS[card.suit]}</span>
        </>
      ) : (
        <span>{card.kind === 'Wizard' ? 'W' : 'J'}</span>
      )}
    </button>
  )
}
