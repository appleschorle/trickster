import type { GameState } from '../../game/types'
import { cardLabel } from '../cardLabel'
import { PlayingCard } from './PlayingCard'

function trumpDescription(state: GameState): string {
  const card = state.trumpCard
  if (!card) return 'No card flipped (last round) - no trump'
  if (card.kind === 'Jester') return 'Jester flipped - no trump'
  if (card.kind === 'Wizard') {
    return state.trumpSuit ? `Wizard flipped - dealer chose ${state.trumpSuit}` : 'Wizard flipped - dealer is choosing trump'
  }
  return `${card.suit} (flipped ${cardLabel(card)})`
}

export function RoundInfo({ state }: { state: GameState }) {
  const finished = state.phase === 'finished'
  const roundsLeft = state.totalRounds - state.roundNumber

  return (
    <section className="round-info">
      <div>
        <h2>{finished ? 'Game over' : `Round ${state.roundNumber} of ${state.totalRounds}`}</h2>
        {!finished && (
          <p className="status-line">
            {roundsLeft === 0 ? 'Last round' : `${roundsLeft} ${roundsLeft === 1 ? 'round' : 'rounds'} left after this one`}
          </p>
        )}
      </div>
      {!finished && (
        <div className="trump">
          {state.trumpCard && <PlayingCard card={state.trumpCard} />}
          <p className="status-line">
            <strong>Trump:</strong> {trumpDescription(state)}
          </p>
        </div>
      )}
    </section>
  )
}
