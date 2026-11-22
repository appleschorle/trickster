import { Route, Routes } from 'react-router-dom'
import './game.css'
import { GamePage } from './pages/GamePage'
import { LobbyPage } from './pages/LobbyPage'

export function App() {
  return (
    <div className="app-shell">
      <Routes>
        <Route path="/" element={<LobbyPage />} />
        <Route path="/game/:gameId" element={<GamePage />} />
      </Routes>
    </div>
  )
}
