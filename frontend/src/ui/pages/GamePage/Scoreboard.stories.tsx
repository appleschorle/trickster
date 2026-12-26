import type { GameState, RoundResult } from "../../../game/types";
import {
  baseState,
  makePlayers,
  makeStandings,
  result,
} from "../../../testing/fixtures";
import { Scoreboard } from "./Scoreboard";

function rounds(seed: number, count: number): RoundResult[] {
  return Array.from({ length: count }, (_, i) => {
    const bid = (seed * 5 + i * 3) % (Math.min(i + 1, 3) + 1);
    return result(bid, (seed + i) % 3 === 0 ? Math.min(i + 1, bid + 1) : bid);
  });
}

function midGame(
  completedRounds: number,
  overrides: Partial<GameState> = {},
): GameState {
  const players = makePlayers(4, (seat) => ({
    connected: seat !== 2,
    bot: seat === 3,
  }));
  return baseState({
    phase: "bidding",
    players,
    standings: makeStandings(players, (seat) => ({
      rounds: rounds(seat, completedRounds),
      bid: seat === 1 ? null : seat % 3,
      tricksWon: seat === 0 ? 1 : 0,
    })),
    roundNumber: completedRounds + 1,
    turnPlayerId: "p1",
    dealerPlayerId: "p3",
    unseen: { aces: 0, jokers: 0 },
    ...overrides,
  });
}

function Frame({ state }: { state: GameState }) {
  return (
    <div style={{ width: 300 }}>
      <Scoreboard state={state} />
    </div>
  );
}

export const FirstRound = () => <Frame state={midGame(0)} />;

export const MidGameOtherTurn = () => <Frame state={midGame(6)} />;

export const MidGameYourTurn = () => (
  <Frame state={midGame(6, { turnPlayerId: "p0" })} />
);

export const LongNames = () => {
  const state = midGame(3);
  return (
    <Frame
      state={{
        ...state,
        players: state.players.map((player, i) => ({
          ...player,
          name: i === 0 ? player.name : "Trumpelstiltskin".repeat(i),
        })),
      }}
    />
  );
};
