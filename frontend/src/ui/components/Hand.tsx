import { useState } from 'react'
import type { GameState } from '../../game/types'
import { cardLabel, suitPlural } from '../cardLabel'
import { BlockedBadge } from './Icons'
import { CardFace } from './PlayingCard'

function hint(state: GameState, allLegal: boolean): string {
  const lead = state.currentTrick.leadSuit
  if (allLegal || !lead) return 'Any card can be played'
  return `Follow ${suitPlural(lead).toLowerCase()}, or play a Golden Ace or Joker`
}

export function Hand({ state, onPlayCard }: { state: GameState; onPlayCard: (cardId: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null)
  const isMyTurnToPlay = state.phase === 'playing' && state.turnPlayerId === state.selfPlayerId
  const legal = new Set(state.legalCardIds)
  const selected = isMyTurnToPlay ? state.hand.find((card) => card.id === picked && legal.has(card.id)) : undefined
  const allLegal = state.hand.every((card) => legal.has(card.id))

  const play = (cardId: string) => {
    setPicked(null)
    onPlayCard(cardId)
  }

  return (
    <div className="hand">
      <div className="hand-head">
        <h2 className="card-title">{isMyTurnToPlay ? 'Your turn' : 'Your hand'}</h2>
        {isMyTurnToPlay && <span className="muted">{hint(state, allLegal)}</span>}
      </div>
      <div className="hand-row">
        {state.hand.map((card) => {
          const blocked = isMyTurnToPlay && !legal.has(card.id)
          const isSelected = card.id === selected?.id
          const label = blocked ? `${cardLabel(card)}, cannot be played now` : cardLabel(card)
          return (
            <button
              key={card.id}
              type="button"
              className={`hand-card${isSelected ? ' is-selected' : ''}${blocked ? ' is-blocked' : ''}`}
              aria-label={label}
              aria-pressed={isMyTurnToPlay && !blocked ? isSelected : undefined}
              title={label}
              disabled={!isMyTurnToPlay || blocked}
              onClick={() => (isSelected ? play(card.id) : setPicked(card.id))}
            >
              <CardFace card={card} size="md" />
              {blocked && <BlockedBadge />}
            </button>
          )
        })}
      </div>
      {isMyTurnToPlay && (
        <button
          type="button"
          className="primary-button play-button"
          disabled={!selected}
          onClick={() => selected && play(selected.id)}
        >
          {selected ? `Play ${cardLabel(selected)}` : 'Pick a card'}
        </button>
      )}
    </div>
  )
}
