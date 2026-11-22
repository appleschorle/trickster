import type { Card } from '../../game/types'
import { cardLabel, SUIT_SYMBOLS } from '../cardLabel'

interface PlayingCardProps {
  card: Card
  onClick?: () => void
  dimmed?: boolean
  trump?: boolean
}

function kindClass(card: Card): string {
  if (card.kind === 'Standard') return `suit-${card.suit.toLowerCase()}`
  return card.kind === 'Wizard' ? 'is-wizard' : 'is-jester'
}

function CardFace({ card }: { card: Card }) {
  if (card.kind === 'Standard') {
    return (
      <>
        <span className="card-rank">{card.rank}</span>
        <span className="card-suit">{SUIT_SYMBOLS[card.suit]}</span>
      </>
    )
  }
  return (
    <>
      <span className="card-rank">{card.kind === 'Wizard' ? 'W' : 'J'}</span>
      <span className="card-suit">{card.kind === 'Wizard' ? '★' : '∅'}</span>
      <span className="card-name">{card.kind}</span>
    </>
  )
}

export function PlayingCard({ card, onClick, dimmed, trump }: PlayingCardProps) {
  const label = trump ? `${cardLabel(card)} (trump)` : cardLabel(card)
  const className = ['playing-card', kindClass(card), trump && 'is-trump', dimmed && 'is-dimmed', onClick && 'is-playable']
    .filter(Boolean)
    .join(' ')

  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick} aria-label={label} title={label}>
        <CardFace card={card} />
      </button>
    )
  }
  return (
    <div className={className} role="img" aria-label={label} title={label}>
      <CardFace card={card} />
    </div>
  )
}
