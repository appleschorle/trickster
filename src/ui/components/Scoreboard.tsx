import type { GameState } from '../../game/types'

export function Scoreboard({ state }: { state: GameState }) {
  return (
    <table className="scoreboard">
      <thead>
        <tr>
          <th>Player</th>
          <th>Bid</th>
          <th>Tricks</th>
          <th>Score</th>
        </tr>
      </thead>
      <tbody>
        {state.players.map((player) => {
          const standing = state.standings[player.id]
          return (
            <tr key={player.id} className={player.id === state.turnPlayerId ? 'is-turn' : ''}>
              <td>
                {player.name}
                {player.id === state.dealerPlayerId ? ' (dealer)' : ''}
                {player.bot && <span className="tag">bot</span>}
                {!player.connected && <span className="tag is-offline">offline</span>}
              </td>
              <td>{standing.bid ?? '-'}</td>
              <td>{standing.tricksWon}</td>
              <td>{standing.score}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
