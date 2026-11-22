import type { GameState } from '../../game/types'
import { SUIT_SYMBOLS } from '../cardLabel'
import { PlayingCard } from './PlayingCard'

export function RoundInfo({ state }: { state: GameState }) {
  if (state.phase === 'finished') {
    return (
      <section className="round-info">
        <h2>Game over</h2>
      </section>
    )
  }

  const chosenSuit = state.trumpCard?.kind === 'Wizard' ? state.trumpSuit : null

  return (
    <section className="round-info">
      <h2>
        Round {state.roundNumber} of {state.totalRounds}
      </h2>
      <div className="trump" aria-label={`Trump: ${state.trumpSuit ?? 'none'}`}>
        <span className="trump-label">Trump</span>
        {state.trumpCard ? <PlayingCard card={state.trumpCard} /> : <div className="playing-card is-empty" />}
        {chosenSuit && (
          <span className="tag" title={`Dealer chose ${chosenSuit}`}>
            {SUIT_SYMBOLS[chosenSuit]} {chosenSuit}
          </span>
        )}
      </div>
    </section>
  )
}
