import type { Card } from '../../game/types'
import { cardLabel } from '../cardLabel'
import { JOKER_PATH, STAR_PATH, SUIT_PATHS } from '../cardPaths'

export type CardSize = 'xs' | 'sm' | 'md' | 'lg'

function kindClass(card: Card): string {
  if (card.kind === 'Standard') return `suit-${card.suit.toLowerCase()}`
  return card.kind === 'Ace' ? 'is-ace' : 'is-joker'
}

function corner(card: Card): string {
  if (card.kind === 'Standard') return String(card.rank)
  return card.kind === 'Ace' ? 'A' : 'J'
}

function symbol(card: Card): string {
  if (card.kind === 'Standard') return SUIT_PATHS[card.suit]
  return card.kind === 'Ace' ? STAR_PATH : JOKER_PATH
}

export function CardFace({ card, size = 'md', corners = true }: { card: Card; size?: CardSize; corners?: boolean }) {
  return (
    <span className={`playing-card size-${size} ${kindClass(card)}`}>
      {corners && (
        <>
          <span className="card-corner is-top">{corner(card)}</span>
          <span className="card-corner is-bottom">{corner(card)}</span>
        </>
      )}
      <svg className="card-symbol" viewBox="0 0 24 24" aria-hidden="true">
        <path d={symbol(card)} />
      </svg>
    </span>
  )
}

export function PlayingCard({ card, size, label }: { card: Card; size?: CardSize; label?: string }) {
  const text = label ?? cardLabel(card)
  return (
    <span role="img" aria-label={text} title={text} className="card-holder">
      <CardFace card={card} size={size} />
    </span>
  )
}
