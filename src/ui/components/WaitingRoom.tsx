import { addBot, inviteLink, removeBot } from '../../game/connection'
import type { GameState } from '../../game/types'
import { CopyButton } from './CopyButton'

interface WaitingRoomProps {
  state: GameState
  onStart: () => void
}

export function WaitingRoom({ state, onStart }: WaitingRoomProps) {
  const isHost = state.hostPlayerId === state.selfPlayerId
  const hostName = state.players.find((player) => player.id === state.hostPlayerId)?.name ?? 'the host'

  return (
    <div className="panel">
      <h1>Waiting room</h1>

      <div className="invite">
        <p className="status-line">Share this code so others can join:</p>
        <p className="table-code">{state.gameId}</p>
        <p className="invite-link">{inviteLink(state.gameId)}</p>
        <div className="invite-actions">
          <CopyButton text={state.gameId} label="Copy code" />
          <CopyButton text={inviteLink(state.gameId)} label="Copy invite link" />
        </div>
      </div>

      <h2>
        Players ({state.players.length} of {state.maxPlayers})
      </h2>
      <p className="status-line">
        {state.players.length >= state.minPlayers
          ? `With ${state.players.length} players the game lasts ${state.totalRounds} rounds.`
          : `At least ${state.minPlayers} players are needed to start.`}
        {state.players.length >= state.maxPlayers && ' The table is full.'}
      </p>
      <ul className="player-list">
        {state.players.map((player) => (
          <li key={player.id}>
            {player.name}
            {player.bot && <span className="tag">bot</span>}
            {player.id === state.hostPlayerId && <span className="tag">host</span>}
            {player.id === state.selfPlayerId && <span className="tag">you</span>}
            {!player.connected && <span className="tag is-offline">offline</span>}
            {isHost && player.bot && (
              <button type="button" className="small-button" onClick={() => removeBot(player.id)}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>

      {isHost ? (
        <>
          <button type="button" onClick={addBot} disabled={state.players.length >= state.maxPlayers}>
            Add bot
          </button>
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
