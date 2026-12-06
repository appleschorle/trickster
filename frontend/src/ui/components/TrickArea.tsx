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
  const yourTurn = !highlight && state.turnPlayerId === state.selfPlayerId
  return (
    <div className={`trick-status${highlight ? ' is-winning' : ''}${yourTurn ? ' is-your-turn' : ''}`} role="status">
      {highlight && <CrownIcon />}
      <span>{text}</span>
    </div>
  )
}

function seatsFromLeader(state: GameState): string[] {
  const ids = state.players.map((player) => player.id)
  const { plays } = state.currentTrick
  const leaderId =
    plays[0]?.playerId ??
    state.turnPlayerId
  const start = Math.max(0, ids.indexOf(leaderId))
  return [...ids.slice(start), ...ids.slice(0, start)]
}

export function TrickArea({ state }: { state: GameState }) {
  const { plays, winningCardId, leadSuit } = state.currentTrick
  const { trickNumber } = roundStats(state)
  const beforeFirstTrick = state.phase === 'bidding' || state.phase === 'choosing-trump'
  const trickInProgress = state.phase === 'playing' || state.phase === 'trick-complete'
  const seats = trickInProgress ? seatsFromLeader(state) : []

  return (
    <section className="surface table-area">
      <div className="table-head">
        <span className="eyebrow">
          {beforeFirstTrick ? 'Before the first trick' : `Trick ${trickNumber} of ${state.roundNumber}`}
        </span>
        <TrumpBadge state={state} />
      </div>

      <div className="table-center">
        <Status state={state} />
        {seats.length > 0 && (
          <div className="trick-row">
            {seats.map((playerId) => {
              const playIndex = plays.findIndex((play) => play.playerId === playerId)
              const card = plays[playIndex]?.card
              const winning = !!card && card.id === winningCardId
              const isTurn = playerId === state.turnPlayerId
              const isSelf = playerId === state.selfPlayerId
              const who = nameFor(state, playerId)
              const classes = ['trick-play', winning && 'is-winning', isTurn && 'is-turn', isSelf && 'is-self']
              return (
                <div key={playerId} className={classes.filter(Boolean).join(' ')}>
                  <div className="trick-marker">
                    {playIndex === 0 && (
                      <span className="led-marker" role="img" aria-label="Led this trick" title="Led this trick">
                        {leadSuit ? <SuitIcon suit={leadSuit} size={16} /> : <AllSuitsIcon />}
                      </span>
                    )}
                    {winning && (
                      <span
                        className="win-marker"
                        role="img"
                        aria-label="Winning this trick"
                        title="Winning this trick"
                      >
                        <CrownIcon size={17} filled />
                      </span>
                    )}
                    {isTurn && (
                      <span className={`turn-pill${isSelf ? '' : ' is-other'}`}>{isSelf ? 'Your turn' : 'Turn'}</span>
                    )}
                  </div>
                  {card ? (
                    <PlayingCard card={card} size="lg" label={`${who}: ${cardLabel(card)}`} />
                  ) : (
                    <span
                      className="card-slot size-lg"
                      role="img"
                      aria-label={isTurn ? `${who}: to play` : `${who}: waiting`}
                    >
                      {isSelf && (
                        <>
                          Your
                          <br />
                          card
                        </>
                      )}
                    </span>
                  )}
                  <span className="trick-name">{who}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
