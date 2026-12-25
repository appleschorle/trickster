import type { GameState } from "../../../game/types";
import {
  baseState,
  makePlayers,
  makeStandings,
} from "../../../testing/fixtures";
import { RoundCounter } from "./RoundCounter";
import { YourRound } from "./YourRound";

const players = makePlayers(4);

function round(
  bid: number | null,
  tricksWon: number,
  tricksPlayed: number,
  overrides: Partial<GameState> = {},
): GameState {
  return baseState({
    players,
    roundNumber: 6,
    standings: makeStandings(players, (seat) =>
      seat === 0
        ? { bid, tricksWon }
        : { bid: 1, tricksWon: seat === 1 ? tricksPlayed - tricksWon : 0 },
    ),
    unseen: { aces: 2, jokers: 3 },
    ...overrides,
  });
}

function Frame({ state }: { state: GameState }) {
  return (
    <div style={{ width: 300 }}>
      <YourRound state={state} />
    </div>
  );
}

export const NoBidYet = () => (
  <Frame state={round(null, 0, 0, { phase: "bidding" })} />
);
export const TricksStillNeeded = () => <Frame state={round(3, 1, 2)} />;
export const OneTrickNeeded = () => <Frame state={round(2, 1, 3)} />;
export const BidMetAvoidMore = () => <Frame state={round(2, 2, 3)} />;
export const OverBid = () => <Frame state={round(1, 3, 4)} />;
export const OutOfReach = () => <Frame state={round(5, 0, 4)} />;
export const NothingUnseen = () => (
  <Frame state={round(2, 1, 3, { unseen: { aces: 0, jokers: 0 } })} />
);

export const Counter = () => (
  <div className="top-bar">
    <div className="top-bar-center">
      <RoundCounter state={baseState({ roundNumber: 1, totalRounds: 15 })} />
    </div>
  </div>
);
export const CounterGameOver = () => (
  <div className="top-bar">
    <div className="top-bar-center">
      <RoundCounter state={baseState({ phase: "finished" })} />
    </div>
  </div>
);
