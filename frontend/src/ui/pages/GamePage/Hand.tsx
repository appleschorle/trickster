import { useEffect, useState } from 'react'
import { SUITS, type Card, type GameState, type Suit } from '../../../game/types'
import { cardLabel, suitPlural } from '../../components/PlayingCard/cardLabel'
import { BlockedBadge } from '../../components/Icons'
import { CardFace } from '../../components/PlayingCard'

// If the server rejects a play the card must reappear, so the fade is undone after this long.
const LEAVING_FALLBACK_MS = 2000

function suitOrder(trumpSuit: Suit | null): Suit[] {
  if (!trumpSuit) return [...SUITS]
  return [trumpSuit, ...SUITS.filter((suit) => suit !== trumpSuit)]
}

function sortHand(hand: Card[], trumpSuit: Suit | null): Card[] {
  const suits = suitOrder(trumpSuit)
  const group = ({ kind }: Card) => {
    if (kind === 'Ace') return 0
    if (kind === 'Joker') return suits.length + 1
    return suits.indexOf(kind) + 1
  }
  return [...hand].sort((a, b) => group(a) - group(b) || b.rank - a.rank || a.id.localeCompare(b.id))
}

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
  const [leaving, setLeaving] = useState<string | null>(null)
  const isMyTurnToPlay = state.phase === 'playing' && state.turnPlayerId === state.selfPlayerId
  const canSelect = state.phase === 'playing' || state.phase === 'trick-complete'
  const legal = new Set(state.legalCardIds)
  const isBlocked = (cardId: string) => isMyTurnToPlay && !legal.has(cardId)
  const selected = canSelect ? state.hand.find((card) => card.id === picked && !isBlocked(card.id)) : undefined
  const allLegal = state.hand.every((card) => legal.has(card.id))
  const cards = sortHand(state.hand, state.trumpSuit)
  const showPlayButton = canSelect && state.hand.length > 0

  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(() => setLeaving(null), LEAVING_FALLBACK_MS)
    return () => window.clearTimeout(timer)
  }, [leaving])

  const play = (cardId: string) => {
    setPicked(null)
    setLeaving(cardId)
    onPlayCard(cardId)
  }

  return (
    <div className={`hand${isMyTurnToPlay ? ' is-turn' : ''}`}>
      <div className="hand-head">
        <div className="hand-title">
          {isMyTurnToPlay ? <span className="turn-pill">Your turn</span> : <h2 className="card-title">Your hand</h2>}
        </div>
        <span className="muted hand-hint">
          {canSelect ? (isMyTurnToPlay ? hint(state, allLegal) : 'Select a card now to have it ready for your turn') : '\u00a0'}
        </span>
      </div>
      <div className="hand-row">
        {cards.map((card) => {
          const blocked = isBlocked(card.id)
          const isSelected = card.id === selected?.id
          const isLeaving = card.id === leaving
          const label = blocked ? `${cardLabel(card)}, cannot be played now` : cardLabel(card)
          return (
            <button
              key={card.id}
              type="button"
              className={`hand-card${isSelected ? ' is-selected' : ''}${blocked ? ' is-blocked' : ''}${isLeaving ? ' is-leaving' : ''}`}
              aria-label={label}
              aria-pressed={!canSelect || blocked ? undefined : isSelected}
              title={label}
              disabled={!canSelect || blocked || isLeaving}
              onClick={() => setPicked(isSelected ? null : card.id)}
            >
              <CardFace card={card} size="md" />
              {blocked && <BlockedBadge />}
            </button>
          )
        })}
      </div>
      <button
        type="button"
        className={`primary-button play-button${showPlayButton ? '' : ' is-placeholder'}`}
        aria-hidden={!showPlayButton || undefined}
        disabled={!isMyTurnToPlay || !selected}
        onClick={() => selected && play(selected.id)}
      >
        {buttonText(isMyTurnToPlay, selected ? cardLabel(selected) : null)}
      </button>
    </div>
  )
}
