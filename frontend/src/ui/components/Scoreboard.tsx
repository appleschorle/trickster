import type { GameState } from '../../game/types'
import { nameFor, roundStats } from '../roundStats'

function tagFor(state: GameState, playerId: string, offline: boolean): string {
  const tags: string[] = []
  if (playerId === state.turnPlayerId && state.phase !== 'finished') tags.push(playerId === state.selfPlayerId ? 'your turn' : 'to play')
  if (playerId === state.dealerPlayerId && state.phase !== 'finished') tags.push('dealer')
  if (offline) tags.push('offline')
  return tags.join(' · ')
}

function BidBalance({ state }: { state: GameState }) {
  const { totalBid, tricksLeft } = roundStats(state)
  const diff = totalBid - state.roundNumber
  const title = diff > 0 ? `Overbid by ${diff}` : diff < 0 ? `Underbid by ${-diff}` : 'Bids match the tricks'
  return (
    <div className="sheet-foot">
      <span className="stack">
        <span className="strong">{title}</span>
        <span className="muted small">
          {totalBid} {totalBid === 1 ? 'trick' : 'tricks'} bid · {tricksLeft} to play
        </span>
      </span>
      <span className={`diff-chip${diff > 0 ? ' is-over' : diff < 0 ? ' is-under' : ''}`}>
        {diff > 0 ? `+${diff}` : diff}
      </span>
    </div>
  )
}

export function Scoreboard({ state }: { state: GameState }) {
  const finished = state.phase === 'finished'
  const players = finished
    ? [...state.players].sort((a, b) => state.standings[b.id].score - state.standings[a.id].score)
    : state.players
  const { allBid } = roundStats(state)

  return (
    <div className="surface aside-card">
      <h2 className="card-title">{finished ? 'Final scores' : 'Score sheet'}</h2>
      <table className="score-sheet">
        <thead>
          <tr>
            <th scope="col">Player</th>
            <th scope="col">Bid</th>
            <th scope="col">Won</th>
            <th scope="col" className="num">
              Pts
            </th>
          </tr>
        </thead>
        <tbody>
          {players.map((player) => {
            const standing = state.standings[player.id]
            const isSelf = player.id === state.selfPlayerId
            const isTurn = !finished && player.id === state.turnPlayerId
            const tag = tagFor(state, player.id, !player.connected && !player.bot)
            const classes = [isSelf && 'is-self', isTurn && (isSelf ? 'is-turn' : 'is-other-turn')]
              .filter(Boolean)
              .join(' ')
            return (
              <tr key={player.id} className={classes || undefined} aria-current={isTurn ? 'true' : undefined}>
                <th scope="row">
                  {nameFor(state, player.id)}
                  {tag && <span className="row-tag">{tag}</span>}
                </th>
                <td>{standing.bid ?? '–'}</td>
                <td>{standing.tricksWon}</td>
                <td className="num strong">{standing.score}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!finished && allBid && state.phase !== 'round-scored' && <BidBalance state={state} />}
    </div>
  )
}
