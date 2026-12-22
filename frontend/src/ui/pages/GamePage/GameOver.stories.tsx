import type {
  GameState,
  PlayerStanding,
  RoundResult,
} from "../../../game/types";
import { GameOver } from "./GameOver";

const DECK_SIZE = 60;

function points(bid: number, tricksWon: number): number {
  return bid === tricksWon ? 20 + 10 * bid : -10 * Math.abs(bid - tricksWon);
}

function playedRounds(seed: number, totalRounds: number): RoundResult[] {
  return Array.from({ length: totalRounds }, (_, i) => {
    const cards = i + 1;
    const bid = (seed * 7 + i * 3) % (Math.min(cards, 4) + 1);
    const tricksWon = (seed + i) % 3 === 0 ? Math.min(cards, bid + 1) : bid;
    return { bid, tricksWon, points: points(bid, tricksWon) };
  });
}

function finishedGame(
  names: string[],
  roundsFor: (seat: number, totalRounds: number) => RoundResult[],
): GameState {
  const totalRounds = DECK_SIZE / names.length;
  const players = names.map((name, seat) => ({
    id: `p${seat}`,
    name,
    connected: true,
    bot: seat > 0,
    ready: true,
  }));
  const standings: Record<string, PlayerStanding> = {};
  players.forEach((player, seat) => {
    const rounds = roundsFor(seat, totalRounds);
    standings[player.id] = {
      playerId: player.id,
      score: rounds.reduce((sum, round) => sum + round.points, 0),
      bid: null,
      tricksWon: 0,
      rounds,
    };
  });
  return {
    gameId: "STORY",
    selfPlayerId: "p0",
    hostPlayerId: "p0",
    canStart: false,
    canCancel: false,
    phase: "finished",
    players,
    standings,
    minPlayers: 3,
    maxPlayers: 6,
    roundNumber: totalRounds,
    totalRounds,
    trumpCard: null,
    trumpSuit: null,
    turnPlayerId: null,
    dealerPlayerId: null,
    hand: [],
    legalCardIds: [],
    currentTrick: { leadSuit: null, plays: [], winningCardId: null },
    lastTrickWinnerId: null,
    unseen: { aces: 0, jokers: 0 },
    noMatchingBids: false,
    forbiddenBid: null,
  };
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
    )}
  />
);

export const EveryoneNegative = () => (
  <Screen
    state={finishedGame(["Eugene", "Ada", "Brook"], (seat, total) =>
      Array.from({ length: total }, (_, i) => {
        const bid = Math.min(i + 1, 2);
        const tricksWon = i % 4 === seat ? bid : 0;
        return { bid, tricksWon, points: points(bid, tricksWon) };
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
          return { bid, tricksWon, points: points(bid, tricksWon) };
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
        return { bid, tricksWon, points: points(bid, tricksWon) };
      }),
    )}
  />
);
