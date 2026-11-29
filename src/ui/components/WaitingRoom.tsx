import { addBot, inviteLink, leaveTable, removeBot, startGame } from '../../game/connection'
import type { GameState, Player } from '../../game/types'
import { CopyButton } from './CopyButton'
import { BackIcon, ClockIcon } from './Icons'
import { Brand, TopBar } from './TopBar'

const DECK_SIZE = 60

function status(player: Player): { label: string; tone: 'ok' | 'idle' } {
  if (player.bot) return { label: 'Bot', tone: 'ok' }
  return player.connected ? { label: 'Connected', tone: 'ok' } : { label: 'Offline', tone: 'idle' }
}

export function WaitingRoom({ state, error }: { state: GameState; error: string | null }) {
  const isHost = state.hostPlayerId === state.selfPlayerId
  const hostName = state.players.find((player) => player.id === state.hostPlayerId)?.name ?? 'the host'
  const count = state.players.length
  const full = count >= state.maxPlayers
  const enough = count >= state.minPlayers
  const offline = state.players.filter((player) => !player.connected && !player.bot)

  const waitingText = !isHost
    ? `Waiting for ${hostName} to start the game…`
    : !enough
      ? `At least ${state.minPlayers} players are needed — invite friends or add bots.`
      : offline.length > 0
        ? `Waiting for ${offline.map((player) => player.name).join(', ')} to reconnect…`
        : 'Everyone is here. Start when you like.'

  return (
    <div className="screen">
      <TopBar
        start={
          <button type="button" className="ghost-button" onClick={leaveTable}>
            <BackIcon />
            Leave
          </button>
        }
        center={<Brand />}
        end={<span className="muted">Lobby</span>}
      />

      <div className="lobby-body">
        <section className="surface lobby-players">
          <div className="section-head">
            <h1 className="section-title">Players</h1>
            <span className="muted">
              {count} of {state.maxPlayers} joined
            </span>
          </div>
          {error && <p className="error-text">{error}</p>}
          <ul className="player-list">
            {state.players.map((player) => {
              const chip = status(player)
              const isSelf = player.id === state.selfPlayerId
              const role = player.id === state.hostPlayerId ? 'Host' : player.bot ? 'Bot' : 'Player'
              return (
                <li key={player.id} className="player-row">
                  <span className="avatar" aria-hidden="true">
                    {player.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="player-meta">
                    <span className="player-name">
                      {player.name}
                      {isSelf && ' (you)'}
                    </span>
                    <span className="muted small">{role}</span>
                  </span>
                  {isHost && player.bot && (
                    <button type="button" className="ghost-button small" onClick={() => removeBot(player.id)}>
                      Remove
                    </button>
                  )}
                  <span className={`status-chip is-${chip.tone}`}>
                    <span className="status-dot" />
                    {chip.label}
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="lobby-wait muted">
            <ClockIcon />
            {waitingText}
          </p>
        </section>

        <aside className="lobby-aside">
          <div className="surface aside-card">
            <span className="eyebrow">Game code</span>
            <span className="game-code">{state.gameId}</span>
            <div className="button-pair">
              <CopyButton text={state.gameId} label="Copy code" />
              <CopyButton text={inviteLink(state.gameId)} label="Copy invite link" />
            </div>
          </div>

          <div className="surface aside-card">
            <h2 className="card-title">Game settings</h2>
            <div className="kv">
              <span className="muted">Players</span>
              <span className="strong">{count}</span>
            </div>
            <div className="kv">
              <span className="muted">Rounds</span>
              <span className="strong">{enough ? state.totalRounds : '—'}</span>
            </div>
            <div className="kv">
              <span className="muted">Deck</span>
              <span className="strong">{DECK_SIZE} cards</span>
            </div>
          </div>

          {isHost ? (
            <>
              <button type="button" className="outline-button" onClick={addBot} disabled={full}>
                {full ? 'Table is full' : 'Add bot'}
              </button>
              <button type="button" className="primary-button" onClick={startGame} disabled={!state.canStart}>
                Start game
              </button>
            </>
          ) : null}
          <span className="muted small center">Only the host can start the game.</span>
        </aside>
      </div>
    </div>
  )
}
