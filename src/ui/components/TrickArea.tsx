import type { GameState } from '../../game/types'
import { PlayingCard } from './PlayingCard'

export function TrickArea({ state }: { state: GameState }) {
  const nameFor = (playerId: string) => state.players.find((player) => player.id === playerId)?.name ?? playerId

  return (
    <div className="trick-area">
      <h2>Current trick</h2>
      <div className="card-row">
        {state.currentTrick.plays.map(({ playerId, card }) => (
          <div key={card.id}>
            <PlayingCard card={card} />
            <p className="status-line">{nameFor(playerId)}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
