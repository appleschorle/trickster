import { Link } from 'react-router-dom'
import { BiddingPanel } from '../components/BiddingPanel'
import { Hand } from '../components/Hand'
import { Scoreboard } from '../components/Scoreboard'
import { TrickArea } from '../components/TrickArea'
import { TrumpChooser } from '../components/TrumpChooser'
import { WaitingRoom } from '../components/WaitingRoom'
import { chooseTrump, leave, placeBid, playCard, startGame, useGame } from '../../game/connection'

export function GamePage() {
  const { state, error } = useGame()

  if (!state) {
    return (
      <div className="panel">
        {error && <p className="error-banner">{error}</p>}
        <p>Not connected to a game.</p>
        <Link to="/">Back to lobby</Link>
      </div>
    )
  }

  if (state.phase === 'lobby') {
    return (
      <div className="panel">
        {error && <p className="error-banner">{error}</p>}
        <WaitingRoom state={state} onStart={startGame} />
        <button type="button" onClick={leave}>
          Leave table
        </button>
      </div>
    )
  }

  const isDealer = state.dealerPlayerId === state.selfPlayerId
  const isMyTurn = state.turnPlayerId === state.selfPlayerId

  return (
    <div className="panel">
      <h1>Round {state.roundNumber}</h1>
      <p className="status-line">Trump: {state.trumpSuit ?? 'None'}</p>
      {error && <p className="error-banner">{error}</p>}

      {state.phase === 'choosing-trump' && isDealer && <TrumpChooser onChooseTrump={chooseTrump} />}
      {state.phase === 'bidding' && isMyTurn && <BiddingPanel roundNumber={state.roundNumber} onSubmitBid={placeBid} />}
      {state.phase === 'round-scored' && <p className="status-line">Round complete - next round starting soon...</p>}
      {state.phase === 'finished' && <p className="status-line">Game over!</p>}

      <TrickArea state={state} />
      <Scoreboard state={state} />
      <Hand state={state} onPlayCard={playCard} />

      <button type="button" onClick={leave}>
        Leave game
      </button>
    </div>
  )
}
