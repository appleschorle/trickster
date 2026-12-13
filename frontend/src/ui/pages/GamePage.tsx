import { BiddingPanel } from '../components/BiddingPanel'
import { GameOver } from '../components/GameOver'
import { Hand } from '../components/Hand'
import { Scoreboard } from '../components/Scoreboard'
import { TrickArea } from '../components/TrickArea'
import { TrumpChooser } from '../components/TrumpChooser'
import { WaitingRoom } from '../components/WaitingRoom'
import { YourRound } from '../components/YourRound'
import { Brand, TopBar } from '../components/TopBar'
import { cancelGame, chooseTrump, placeBid, playCard, useGame } from '../../game/connection'
import type { GameState } from '../../game/types'

function RoundCounter({ state }: { state: GameState }) {
  if (state.phase === 'finished') return <span className="round-label">Game over</span>
  return (
    <div className="round-counter">
      <span className="round-label">Round</span>
      <span className="round-number">{state.roundNumber}</span>
      <span className="round-total">/ {state.totalRounds}</span>
      <span className="muted small round-cards">
        {state.roundNumber} {state.roundNumber === 1 ? 'card' : 'cards'} each this round
      </span>
    </div>
  )
}

export function GamePage({ state, onShowRules }: { state: GameState; onShowRules: () => void }) {
  const { status, error } = useGame()
  const offline = status !== 'connected'

  if (state.phase === 'lobby') {
    return (
      <fieldset className="bare-fieldset" disabled={offline}>
        <WaitingRoom state={state} error={error} />
      </fieldset>
    )
  }

  const isHost = state.hostPlayerId === state.selfPlayerId
  const isDealer = state.dealerPlayerId === state.selfPlayerId
  const isMyTurn = state.turnPlayerId === state.selfPlayerId
  const finished = state.phase === 'finished'
  const confirmCancel = () => {
    if (window.confirm('Cancel the game for everyone?')) cancelGame()
  }

  return (
    <fieldset className="bare-fieldset" disabled={offline}>
      <div className="screen">
        <TopBar
          start={<Brand />}
          center={<RoundCounter state={state} />}
          end={
            <>
              {!finished && state.canCancel && (
                <button type="button" className="danger-button" onClick={confirmCancel}>
                  {isHost ? 'Cancel game' : 'Cancel (host offline)'}
                </button>
              )}
              <button type="button" className="ghost-button" onClick={onShowRules}>
                Rules
              </button>
            </>
          }
        />

        <div className="game-body">
          <main className="game-main">
            {error && <p className="error-text">{error}</p>}
            {finished ? <GameOver state={state} /> : <TrickArea state={state} />}
            {!finished && (
              <section className="game-footer">
                <Hand key={state.roundNumber} state={state} onPlayCard={playCard} />
                {state.phase === 'choosing-trump' && isDealer && <TrumpChooser onChooseTrump={chooseTrump} />}
                {state.phase === 'bidding' && isMyTurn && (
                  <BiddingPanel
                    key={state.roundNumber}
                    roundNumber={state.roundNumber}
                    forbiddenBid={state.forbiddenBid}
                    onSubmitBid={placeBid}
                  />
                )}
              </section>
            )}
          </main>

          {!finished && (
            <aside className="game-aside">
              <Scoreboard state={state} />
              <YourRound state={state} />
            </aside>
          )}
        </div>
      </div>
    </fieldset>
  )
}
