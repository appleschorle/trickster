import { BiddingPanel } from '../components/BiddingPanel'
import { Hand } from '../components/Hand'
import { RoundInfo } from '../components/RoundInfo'
import { Scoreboard } from '../components/Scoreboard'
import { TrickArea } from '../components/TrickArea'
import { TrumpChooser } from '../components/TrumpChooser'
import { WaitingRoom } from '../components/WaitingRoom'
import { cancelGame, chooseTrump, leaveTable, placeBid, playCard, startGame, useGame } from '../../game/connection'
import type { GameState } from '../../game/types'

export function GamePage({ state }: { state: GameState }) {
  const { status, error } = useGame()
  const offline = status !== 'connected'

  if (state.phase === 'lobby') {
    return (
      <fieldset className="panel bare-fieldset" disabled={offline}>
        {error && <p className="error-banner">{error}</p>}
        <WaitingRoom state={state} onStart={startGame} />
        <button type="button" onClick={leaveTable}>
          Leave table
        </button>
      </fieldset>
    )
  }

  const isHost = state.hostPlayerId === state.selfPlayerId
  const confirmCancel = () => {
    if (window.confirm('Cancel the game for everyone?')) cancelGame()
  }
  const isDealer = state.dealerPlayerId === state.selfPlayerId
  const isMyTurn = state.turnPlayerId === state.selfPlayerId

  return (
    <fieldset className="panel bare-fieldset" disabled={offline}>
      <div className="game-header">
        <p className="table-label">Table {state.gameId}</p>
        {state.phase !== 'finished' && state.canCancel && (
          <button type="button" className="danger-button small-button" onClick={confirmCancel}>
            {isHost ? 'Cancel game' : 'Cancel game (host offline)'}
          </button>
        )}
      </div>
      {error && <p className="error-banner">{error}</p>}

      <Scoreboard state={state} />
      <RoundInfo state={state} />
      {state.phase === 'round-scored' && <p className="status-line">Round complete - next round starting soon...</p>}

      {state.phase !== 'finished' && <TrickArea state={state} />}

      <section>
        {state.phase === 'choosing-trump' && isDealer && <TrumpChooser onChooseTrump={chooseTrump} />}
        {state.phase === 'bidding' && isMyTurn && <BiddingPanel roundNumber={state.roundNumber} onSubmitBid={placeBid} />}
        <Hand state={state} onPlayCard={playCard} />
      </section>

      {state.phase === 'finished' && (
        <button type="button" onClick={leaveTable}>
          Back to lobby
        </button>
      )}
    </fieldset>
  )
}
