import type { GameState } from '../../game/types'
import { cardLabel, suitPlural } from '../cardLabel'
import { nameFor, roundStats } from '../roundStats'
import { AllSuitsIcon, CrownIcon, SuitIcon } from './Icons'
import { PlayingCard } from './PlayingCard'

function TrumpBadge({ state }: { state: GameState }) {
  const { trumpCard, trumpSuit } = state
  const description = trumpSuit
    ? suitPlural(trumpSuit)
    : trumpCard?.kind === 'Ace'
      ? "Dealer's choice"
      : 'No trump'
  const detail =
    trumpCard?.kind === 'Ace'
      ? trumpSuit
        ? `Dealer chose ${suitPlural(trumpSuit)}`
        : 'Golden Ace flipped'
      : trumpCard?.kind === 'Joker'
        ? 'Joker flipped'
        : trumpCard
          ? cardLabel(trumpCard)
          : 'Last round'

  return (
    <div className="trump-badge" aria-label={`Trump: ${description}`}>
      {trumpCard ? (
        <PlayingCard card={trumpCard} size="sm" label={`Trump card: ${cardLabel(trumpCard)}`} />
      ) : (
        <span className="card-slot size-sm" aria-hidden="true" />
      )}
      <span className="trump-text">
        <span className="eyebrow">Trump</span>
        <span className="trump-name">
          {trumpSuit && trumpCard?.kind !== 'Standard' && <SuitIcon suit={trumpSuit} size={14} />}
          {trumpCard?.kind === 'Standard' ? cardLabel(trumpCard) : description}
        </span>
        {trumpCard?.kind !== 'Standard' && <span className="trump-detail">{detail}</span>}
      </span>
    </div>
  )
}

function Status({ state }: { state: GameState }) {
  const { plays, winningCardId } = state.currentTrick
  const winner = plays.find((play) => play.card.id === winningCardId)
  const turn = state.turnPlayerId ? nameFor(state, state.turnPlayerId) : null

  let text: React.ReactNode = null
  if (state.phase === 'round-scored') text = 'Round complete — next round starting soon…'
  else if (state.phase === 'choosing-trump') text = `${state.dealerPlayerId ? nameFor(state, state.dealerPlayerId) : 'The dealer'} ${state.dealerPlayerId === state.selfPlayerId ? 'choose' : 'chooses'} trump`
  else if (state.phase === 'bidding') text = turn === 'You' ? 'Your bid' : turn ? `${turn} is bidding` : 'Bidding'
  else if (winner) {
    const who = nameFor(state, winner.playerId)
    const verb = state.phase === 'trick-complete' ? (who === 'You' ? 'win' : 'wins') + ' the trick' : who === 'You' ? 'are winning' : 'is winning'
    text = (
      <>
        <b>
          {who} {verb}
        </b>{' '}
        with {cardLabel(winner.card)}
      </>
    )
  } else if (turn) text = turn === 'You' ? 'Your lead' : `${turn} leads`

  if (!text) return null
  const highlight = !!winner && state.phase !== 'round-scored'
  return (
    <div className={`trick-status${highlight ? ' is-winning' : ''}`} role="status">
      {highlight && <CrownIcon />}
      <span>{text}</span>
    </div>
  )
}

export function TrickArea({ state }: { state: GameState }) {
  const { plays, winningCardId, leadSuit } = state.currentTrick
  const { trickNumber } = roundStats(state)
  const selfPlayed = plays.some((play) => play.playerId === state.selfPlayerId)
  const showSelfSlot = (state.phase === 'playing' || state.phase === 'bidding') && !selfPlayed

  return (
    <section className="surface table-area">
      <div className="table-head">
        <span className="eyebrow">
          {state.phase === 'bidding' || state.phase === 'choosing-trump'
            ? 'Before the first trick'
            : `Trick ${trickNumber} of ${state.roundNumber}`}
        </span>
        <TrumpBadge state={state} />
      </div>

      <div className="table-center">
        <Status state={state} />
        <div className="trick-row">
          {plays.map(({ playerId, card }, index) => {
            const winning = card.id === winningCardId
            const who = nameFor(state, playerId)
            return (
              <div key={card.id} className={`trick-play${winning ? ' is-winning' : ''}`}>
                <div className="trick-marker">
                  {index === 0 && (
                    <span className="led-marker" role="img" aria-label="Led this trick" title="Led this trick">
                      {leadSuit ? <SuitIcon suit={leadSuit} size={16} /> : <AllSuitsIcon />}
                    </span>
                  )}
                  {winning && (
                    <span className="win-marker" role="img" aria-label="Winning this trick" title="Winning this trick">
                      <CrownIcon size={17} filled />
                    </span>
                  )}
                </div>
                <PlayingCard card={card} size="lg" label={`${who}: ${cardLabel(card)}`} />
                <span className="trick-name">{who}</span>
              </div>
            )
          })}
          {showSelfSlot && (
            <div className="trick-play">
              <div className="trick-marker" />
              <span className="card-slot size-lg">
                Your
                <br />
                card
              </span>
              <span className="trick-name">You</span>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
