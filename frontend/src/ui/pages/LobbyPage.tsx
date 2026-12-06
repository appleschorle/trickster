import { useState } from 'react'
import { enterTable, useGame, type TableMode } from '../../game/connection'
import type { Card } from '../../game/types'
import { CardFace } from '../components/PlayingCard'
import { ThemeToggle } from '../components/TopBar'

const SEAT_OPTIONS = [3, 4, 5, 6]
const DECK_SIZE = 60

const FAN: { card: Card; tilt: number }[] = [
  { card: { id: 'fan-c', kind: 'Standard', suit: 'Clubs', rank: 7 }, tilt: -8 },
  { card: { id: 'fan-d', kind: 'Standard', suit: 'Diamonds', rank: 7 }, tilt: -4 },
  { card: { id: 'fan-h', kind: 'Standard', suit: 'Hearts', rank: 7 }, tilt: 0 },
  { card: { id: 'fan-s', kind: 'Standard', suit: 'Spades', rank: 7 }, tilt: 0 },
  { card: { id: 'fan-a', kind: 'Ace' }, tilt: 4 },
  { card: { id: 'fan-j', kind: 'Joker' }, tilt: 8 },
]

function invitedTableCode(): string {
  return new URLSearchParams(location.search).get('table') ?? ''
}

export function LobbyPage({ onShowRules }: { onShowRules: () => void }) {
  const [tableCode, setTableCode] = useState(invitedTableCode)
  const [playerName, setPlayerName] = useState('')
  const [seats, setSeats] = useState(4)
  const [noMatchingBids, setNoMatchingBids] = useState(false)
  const [error, setError] = useState<{ mode: TableMode; message: string } | null>(null)
  const [pending, setPending] = useState<TableMode | null>(null)
  const { status, notice } = useGame()
  const online = status === 'connected'

  const name = playerName.trim()
  const code = tableCode.trim()
  const canCreate = online && !pending && name !== ''
  const canJoin = canCreate && code !== ''

  async function submit(event: React.FormEvent, mode: TableMode) {
    event.preventDefault()
    if (mode === 'create' ? !canCreate : !canJoin) return

    setPending(mode)
    setError(null)
    try {
      await enterTable(
        mode === 'create'
          ? { mode, playerName: name, seats, noMatchingBids }
          : { mode, playerName: name, tableCode: code },
      )
      history.replaceState(null, '', '/')
    } catch (err) {
      setError({ mode, message: err instanceof Error ? err.message : String(err) })
    } finally {
      setPending(null)
    }
  }

  const nameField = (autoFocus: boolean) => (
    <label className="field">
      Your name
      <input
        className="text-input"
        value={playerName}
        maxLength={24}
        onChange={(event) => setPlayerName(event.target.value)}
        autoFocus={autoFocus}
      />
    </label>
  )

  return (
    <div className="home">
      <div className="home-theme">
        <button type="button" className="ghost-button" onClick={onShowRules}>
          Rules
        </button>
        <ThemeToggle />
      </div>
      <div className="home-hero">
        <div className="card-fan" aria-hidden="true">
          {FAN.map(({ card, tilt }) => (
            <span key={card.id} style={{ transform: `rotate(${tilt}deg)` }}>
              <CardFace card={card} size="sm" corners={false} />
            </span>
          ))}
        </div>
        <h1 className="home-title">TRICKSTER</h1>
        <p className="home-tagline">Bid how many tricks you'll take — then take exactly that many.</p>
      </div>

      {notice && <p className="notice-banner">{notice}</p>}
      {!online && <p className="muted">Connecting to the game server…</p>}

      <div className="home-cards">
        <form className="surface home-card" onSubmit={(event) => void submit(event, 'create')}>
          <h2>Create a game</h2>
          {nameField(!tableCode)}
          <div className="field" role="group" aria-labelledby="seats-label">
            <span id="seats-label">Players</span>
            <div className="seat-picker">
              {SEAT_OPTIONS.map((count) => (
                <button
                  key={count}
                  type="button"
                  className={count === seats ? 'is-picked' : undefined}
                  aria-pressed={count === seats}
                  onClick={() => setSeats(count)}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={noMatchingBids}
            className="option-switch"
            onClick={() => setNoMatchingBids(!noMatchingBids)}
          >
            <span className="stack">
              <span className="strong">Bids can't match tricks</span>
              <span className="muted small">The last bidder can't make the total equal the number of tricks</span>
            </span>
            <span className="switch-track" aria-hidden="true" />
          </button>
          <div className="info-row">
            <span className="muted">Rounds</span>
            <span className="strong">{DECK_SIZE / seats} rounds</span>
          </div>
          {error?.mode === 'create' && <p className="error-text">{error.message}</p>}
          <button type="submit" className="primary-button push-down" disabled={!canCreate}>
            {pending === 'create' ? 'Creating…' : 'Create game'}
          </button>
        </form>

        <form className="surface home-card" onSubmit={(event) => void submit(event, 'join')}>
          <h2>Join a game</h2>
          {nameField(!!tableCode)}
          <label className="field">
            Game code
            <input
              className="text-input code-input"
              value={tableCode}
              maxLength={12}
              placeholder="K7QX-92HM"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setTableCode(event.target.value.toUpperCase())}
            />
          </label>
          <span className="muted small">Ask the host for the game code or open their invite link.</span>
          {error?.mode === 'join' && <p className="error-text">{error.message}</p>}
          <button type="submit" className="outline-button push-down" disabled={!canJoin}>
            {pending === 'join' ? 'Joining…' : 'Join game'}
          </button>
        </form>
      </div>
    </div>
  )
}
