import type { GameState, RoundResult } from "../../../game/types";
import {
  baseState,
  makePlayers,
  makeStandings,
  result,
} from "../../../testing/fixtures";
import { GameOver } from "./GameOver";

function playedRounds(seed: number, totalRounds: number): RoundResult[] {
  return Array.from({ length: totalRounds }, (_, i) => {
    const cards = i + 1;
    const bid = (seed * 7 + i * 3) % (Math.min(cards, 4) + 1);
    return result(bid, (seed + i) % 3 === 0 ? Math.min(cards, bid + 1) : bid);
  });
}

function finishedGame(
  names: string[],
  roundsFor: (seat: number, totalRounds: number) => RoundResult[],
  humans = 1,
): GameState {
  const totalRounds = 60 / names.length;
  const players = makePlayers(names.length, (seat) => ({
    name: names[seat],
    bot: seat >= humans,
  }));
  return baseState({
    phase: "finished",
    players,
    standings: makeStandings(players, (seat) => ({
      rounds: roundsFor(seat, totalRounds),
    })),
    roundNumber: totalRounds,
    totalRounds,
    unseen: { aces: 0, jokers: 0 },
    thinkingTimes: players.slice(0, humans).map((player, seat) => ({
      playerId: player.id,
      totalMs: [372_000, 280_000, 665_000, 301_000][seat % 4] + seat * 1000,
      moves: 75,
    })),
  });
}

function Screen({ state }: { state: GameState }) {
  return (
    <div className="game-body">
      <main className="game-main">
        <GameOver state={state} />
      </main>
    </div>
  );
}

export const FourPlayers = () => (
  <Screen
    state={finishedGame(["Eugene", "Ada", "Brook", "Cy"], playedRounds)}
  />
);

export const SeveralHumans = () => (
  <Screen
    state={finishedGame(
      ["Eugene", "Maximiliana Ruiz", "Bartholomew Finn", "Cy"],
      playedRounds,
      3,
    )}
  />
);

export const TieForFirst = () => (
  <Screen
    state={finishedGame(["Eugene", "Ada", "Brook"], (seat, total) =>
      playedRounds(seat === 2 ? 1 : 5, total),
    )}
  />
);

export const SixPlayersLongNames = () => (
  <Screen
    state={finishedGame(
      [
        "Eugene",
        "Maximiliana Ruiz",
        "Bartholomew",
        "Clementine Okoye",
        "Dov",
        "Esperanza",
      ],
      playedRounds,
      6,
    )}
  />
);

export const EveryoneNegative = () => (
  <Screen
    state={finishedGame(["Eugene", "Ada", "Brook"], (seat, total) =>
      Array.from({ length: total }, (_, i) => {
        const bid = Math.min(i + 1, 2);
        const tricksWon = i % 4 === seat ? bid : 0;
        return result(bid, tricksWon);
      }),
    )}
  />
);

export const LeadSwapsHands = () => (
  <Screen
    state={finishedGame(
      ["Eugene", "Ada", "Brook", "Cy", "Dov"],
      (seat, total) =>
        Array.from({ length: total }, (_, i) => {
          const bid = 1 + ((i + seat) % 2);
          const tricksWon =
            Math.floor(i / 3) % 5 === seat || (i + seat) % 4 === 0 ? bid : 0;
          return result(bid, tricksWon);
        }),
    )}
  />
);

export const NeckAndNeck = () => (
  <Screen
    state={finishedGame(["Eugene", "Ada", "Brook", "Cy"], (seat, total) =>
      Array.from({ length: total }, (_, i) => {
        const bid = 1;
        const tricksWon = seat === 3 ? 0 : i % 3 === seat || i < 3 ? 1 : 0;
        return result(bid, tricksWon);
      }),
    )}
  />
);
