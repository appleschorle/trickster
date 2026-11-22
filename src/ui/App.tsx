import { useEffect } from 'react'
import './game.css'
import { connect, useGame } from '../game/connection'
import { GamePage } from './pages/GamePage'
import { LobbyPage } from './pages/LobbyPage'

export function App() {
  const { status, state } = useGame()

  useEffect(() => {
    void connect()
  }, [])

  return (
    <div className="app-shell">
      {status === 'reconnecting' && <p className="connection-banner">Connection lost - reconnecting…</p>}
      {status === 'replaced' && (
        <p className="connection-banner">
          This game is open in another tab.{' '}
          <button type="button" onClick={() => void connect()}>
            Use it here
          </button>
        </p>
      )}

      {status === 'connecting' && !state ? (
        <p className="status-line">Connecting to the game server…</p>
      ) : state ? (
        <GamePage state={state} />
      ) : (
        <LobbyPage />
      )}
    </div>
  )
}
