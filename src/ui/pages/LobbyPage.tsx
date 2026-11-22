import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { enterTable, type TableMode } from '../../game/connection'

export function LobbyPage() {
  const [mode, setMode] = useState<TableMode>('create')
  const [playerName, setPlayerName] = useState('')
  const [gameId, setGameId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const table = gameId.trim()
    const name = playerName.trim()
    if (!table || !name) return

    setPending(true)
    setError(null)
    try {
      await enterTable(mode, table, name)
      navigate(`/game/${encodeURIComponent(table)}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="panel">
      <h1>Trickster</h1>
      <div className="mode-toggle" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'create'} onClick={() => setMode('create')}>
          Create table
        </button>
        <button type="button" role="tab" aria-selected={mode === 'join'} onClick={() => setMode('join')}>
          Join table
        </button>
      </div>
      <form className="panel" onSubmit={handleSubmit}>
        <label className="form-row">
          Your name
          <input value={playerName} onChange={(event) => setPlayerName(event.target.value)} autoFocus />
        </label>
        <label className="form-row">
          Table name
          <input value={gameId} onChange={(event) => setGameId(event.target.value)} />
        </label>
        {error && <p className="error-banner">{error}</p>}
        <button type="submit" disabled={pending || !playerName.trim() || !gameId.trim()}>
          {mode === 'create' ? 'Create table' : 'Join table'}
        </button>
      </form>
    </div>
  )
}
