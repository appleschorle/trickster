import { useState } from 'react'
import type { GameState } from '../../game/types'
import { cardLabel, suitPlural } from '../cardLabel'
import { sortHand } from '../sortHand'
import { BlockedBadge } from './Icons'
import { CardFace } from './PlayingCard'

function hint(state: GameState, allLegal: boolean): string {
  const lead = state.currentTrick.leadSuit
  if (allLegal || !lead) return 'Any card can be played'
  return `Follow ${suitPlural(lead).toLowerCase()}, or play a Golden Ace or Joker`
}

function buttonText(isMyTurnToPlay: boolean, selectedLabel: string | null): string {
  if (isMyTurnToPlay) return selectedLabel ? `Play ${selectedLabel}` : 'Pick a card'
  return selectedLabel ? `${selectedLabel} ready — wait for your turn` : 'Wait for your turn'
}

export function Hand({ state, onPlayCard }: { state: GameState; onPlayCard: (cardId: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null)
  const isMyTurnToPlay = state.phase === 'playing' && state.turnPlayerId === state.selfPlayerId
  const canSelect = state.phase === 'playing' || state.phase === 'trick-complete'
  const legal = new Set(state.legalCardIds)
  const isBlocked = (cardId: string) => isMyTurnToPlay && !legal.has(cardId)
  const selected = canSelect ? state.hand.find((card) => card.id === picked && !isBlocked(card.id)) : undefined
  const allLegal = state.hand.every((card) => legal.has(card.id))
  const cards = sortHand(state.hand, state.trumpSuit)

  const play = (cardId: string) => {
    setPicked(null)
    onPlayCard(cardId)
  }

  return (
    <div className={`hand${isMyTurnToPlay ? ' is-turn' : ''}`}>
      <div className="hand-head">
        {isMyTurnToPlay ? <span className="turn-pill">Your turn</span> : <h2 className="card-title">Your hand</h2>}
        {canSelect && (
          <span className="muted">
            {isMyTurnToPlay ? hint(state, allLegal) : 'Select a card now to have it ready for your turn'}
          </span>
        )}
      </div>
      <div className="hand-row">
        {cards.map((card) => {
          const blocked = isBlocked(card.id)
          const isSelected = card.id === selected?.id
          const label = blocked ? `${cardLabel(card)}, cannot be played now` : cardLabel(card)
          return (
            <button
              key={card.id}
              type="button"
              className={`hand-card${isSelected ? ' is-selected' : ''}${blocked ? ' is-blocked' : ''}`}
              aria-label={label}
              aria-pressed={!canSelect || blocked ? undefined : isSelected}
              title={label}
              disabled={!canSelect || blocked}
              onClick={() => setPicked(isSelected ? null : card.id)}
            >
              <CardFace card={card} size="md" />
              {blocked && <BlockedBadge />}
            </button>
          )
        })}
      </div>
      {canSelect && state.hand.length > 0 && (
        <button
          type="button"
          className="primary-button play-button"
          disabled={!isMyTurnToPlay || !selected}
          onClick={() => selected && play(selected.id)}
        >
          {buttonText(isMyTurnToPlay, selected ? cardLabel(selected) : null)}
        </button>
      )}
    </div>
  )
}
