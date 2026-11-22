import { BiddingPanel } from '../components/BiddingPanel'
import { Hand } from '../components/Hand'
import { Scoreboard } from '../components/Scoreboard'
import { TrickArea } from '../components/TrickArea'
import { TrumpChooser } from '../components/TrumpChooser'
import { WaitingRoom } from '../components/WaitingRoom'
import { chooseTrump, leaveTable, placeBid, playCard, startGame, useGame } from '../../game/connection'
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

  const isDealer = state.dealerPlayerId === state.selfPlayerId
  const isMyTurn = state.turnPlayerId === state.selfPlayerId

  return (
    <fieldset className="panel bare-fieldset" disabled={offline}>
      <h1>Round {state.roundNumber}</h1>
      <p className="status-line">Table {state.gameId}</p>
      <p className="status-line">Trump: {state.trumpSuit ?? 'None'}</p>
      {error && <p className="error-banner">{error}</p>}

      {state.phase === 'choosing-trump' && isDealer && <TrumpChooser onChooseTrump={chooseTrump} />}
      {state.phase === 'bidding' && isMyTurn && <BiddingPanel roundNumber={state.roundNumber} onSubmitBid={placeBid} />}
      {state.phase === 'round-scored' && <p className="status-line">Round complete - next round starting soon...</p>}
      {state.phase === 'finished' && <p className="status-line">Game over!</p>}

      <TrickArea state={state} />
      <Scoreboard state={state} />
      <Hand state={state} onPlayCard={playCard} />

      <button type="button" onClick={leaveTable}>
        Leave game
      </button>
    </fieldset>
  )
}
