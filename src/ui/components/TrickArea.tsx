import type { GameState } from '../../game/types'
import { PlayingCard } from './PlayingCard'

export function TrickArea({ state }: { state: GameState }) {
  const nameFor = (playerId: string) => state.players.find((player) => player.id === playerId)?.name ?? playerId
  const { plays, winningCardId } = state.currentTrick
  const complete = state.phase === 'trick-complete'
  const winner = plays.find((play) => play.card.id === winningCardId)

  return (
    <section className="trick-area">
      <h2>Current trick</h2>
      {complete && winner && (
        <p className="trick-result" role="status">
          {winner.playerId === state.selfPlayerId ? 'You win' : `${nameFor(winner.playerId)} wins`} the trick!
        </p>
      )}
      <div className="card-row">
        {plays.map(({ playerId, card }) => {
          const winning = card.id === winningCardId
          return (
            <div key={card.id} className={`trick-play${winning ? ' is-winning' : ''}`}>
              <PlayingCard card={card} trump={card.kind === 'Standard' && card.suit === state.trumpSuit} />
              <p className="status-line">{nameFor(playerId)}</p>
              {winning && <span className="tag">{complete ? 'won' : 'winning'}</span>}
            </div>
          )
        })}
      </div>
    </section>
  )
}
