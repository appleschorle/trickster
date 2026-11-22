import { useState } from 'react'
import { enterTable, useGame, type TableMode } from '../../game/connection'

function invitedTableCode(): string {
  return new URLSearchParams(location.search).get('table') ?? ''
}

export function LobbyPage() {
  const [tableCode, setTableCode] = useState(invitedTableCode)
  const [mode, setMode] = useState<TableMode>(tableCode ? 'join' : 'create')
  const [playerName, setPlayerName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const { status, notice } = useGame()
  const online = status === 'connected'

  const name = playerName.trim()
  const code = tableCode.trim()
  const ready = online && !pending && name !== '' && (mode === 'create' || code !== '')

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!ready) return

    setPending(true)
    setError(null)
    try {
      await enterTable(mode, name, code)
      history.replaceState(null, '', '/')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="panel">
      <h1>Trickster</h1>
      {notice && <p className="notice-banner">{notice}</p>}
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
          <input value={playerName} maxLength={24} onChange={(event) => setPlayerName(event.target.value)} autoFocus />
        </label>
        {mode === 'join' && (
          <label className="form-row">
            Table code
            <input
              className="code-input"
              value={tableCode}
              maxLength={12}
              placeholder="K7QX-92HM"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setTableCode(event.target.value.toUpperCase())}
            />
          </label>
        )}
        {error && <p className="error-banner">{error}</p>}
        <button type="submit" disabled={!ready}>
          {mode === 'create' ? 'Create table' : 'Join table'}
        </button>
      </form>
    </div>
  )
}
