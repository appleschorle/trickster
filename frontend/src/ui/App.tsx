import { useEffect, useState } from 'react'
import './game.css'
import { connect, useGame } from '../game/connection'
import { GamePage } from './pages/GamePage'
import { LobbyPage } from './pages/LobbyPage'
import { RulesPage } from './pages/RulesPage'

export function App() {
  const { status, state } = useGame()
  const [showRules, setShowRules] = useState(false)

  useEffect(() => {
    void connect()
  }, [])

  const openRules = () => {
    setShowRules(true)
    window.scrollTo(0, 0)
  }
  let page
  if (status === 'connecting' && !state) page = <p className="muted center-screen">Connecting to the game server…</p>
  else if (state) page = <GamePage state={state} onShowRules={openRules} />
  else page = <LobbyPage onShowRules={openRules} />

  return (
    <div className="app-shell">
      {status === 'reconnecting' && <p className="connection-banner">Connection lost — reconnecting…</p>}
      {status === 'replaced' && (
        <p className="connection-banner">
          This game is open in another tab.
          <button type="button" className="ghost-button small" onClick={() => void connect()}>
            Use it here
          </button>
        </p>
      )}
      {showRules && <RulesPage onBack={() => setShowRules(false)} backLabel={state ? 'Back to game' : 'Back'} />}
      <div className="page-slot" hidden={showRules}>
        {page}
      </div>
    </div>
  )
}
