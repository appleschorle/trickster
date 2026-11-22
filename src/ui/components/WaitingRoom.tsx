import type { GameState } from '../../game/types'

interface WaitingRoomProps {
  state: GameState
  onStart: () => void
}

export function WaitingRoom({ state, onStart }: WaitingRoomProps) {
  const isHost = state.hostPlayerId === state.selfPlayerId
  const hostName = state.players.find((player) => player.id === state.hostPlayerId)?.name ?? 'the host'

  return (
    <div className="panel">
      <h1>Table "{state.gameId}"</h1>
      <p className="status-line">Others can join using the table name "{state.gameId}".</p>

      <h2>Players ({state.players.length})</h2>
      <ul className="player-list">
        {state.players.map((player) => (
          <li key={player.id}>
            {player.name}
            {player.id === state.hostPlayerId && <span className="tag">host</span>}
            {player.id === state.selfPlayerId && <span className="tag">you</span>}
            {!player.connected && <span className="tag is-offline">offline</span>}
          </li>
        ))}
      </ul>

      {isHost ? (
        <>
          <button type="button" onClick={onStart} disabled={!state.canStart}>
            Start game
          </button>
          {!state.canStart && (
            <p className="status-line">
              {state.players.every((player) => player.connected)
                ? 'Waiting for more players to join…'
                : 'Waiting for everyone to reconnect…'}
            </p>
          )}
        </>
      ) : (
        <p className="status-line">Waiting for {hostName} to start the game…</p>
      )}
    </div>
  )
}
