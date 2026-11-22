import type { GameState } from '../../game/types'
import { PlayingCard } from './PlayingCard'

interface HandProps {
  state: GameState
  onPlayCard: (cardId: string) => void
}

export function Hand({ state, onPlayCard }: HandProps) {
  const isMyTurnToPlay = state.phase === 'playing' && state.turnPlayerId === state.selfPlayerId
  const legalCardIds = new Set(state.legalCardIds)

  return (
    <div>
      <h2>Your hand</h2>
      <div className="card-row">
        {state.hand.map((card) => {
          const legal = isMyTurnToPlay && legalCardIds.has(card.id)
          return <PlayingCard key={card.id} card={card} onClick={legal ? () => onPlayCard(card.id) : undefined} />
        })}
      </div>
    </div>
  )
}
