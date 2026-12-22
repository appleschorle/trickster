import type {
  GameState,
  PlayerStanding,
  RoundResult,
} from "../../../game/types";
import { Scoreboard } from "./Scoreboard";

function points(bid: number, tricksWon: number): number {
  return bid === tricksWon ? 20 + 10 * bid : -10 * Math.abs(bid - tricksWon);
}

function rounds(seed: number, count: number): RoundResult[] {
  return Array.from({ length: count }, (_, i) => {
    const bid = (seed * 5 + i * 3) % (Math.min(i + 1, 3) + 1);
    const tricksWon = (seed + i) % 3 === 0 ? Math.min(i + 1, bid + 1) : bid;
    return { bid, tricksWon, points: points(bid, tricksWon) };
  });
}

const NAMES = ["Eugene", "Ada", "Bartholomew Finn", "Cy"];

function midGame(
  completedRounds: number,
  overrides: Partial<GameState> = {},
): GameState {
  const players = NAMES.map((name, seat) => ({
    id: `p${seat}`,
    name,
    connected: seat !== 2,
    bot: seat === 3,
    ready: true,
  }));
  const standings: Record<string, PlayerStanding> = {};
  players.forEach((player, seat) => {
    const played = rounds(seat, completedRounds);
    standings[player.id] = {
      playerId: player.id,
      score: played.reduce((sum, round) => sum + round.points, 0),
      bid: seat === 1 ? null : seat % 3,
      tricksWon: seat === 0 ? 1 : 0,
      rounds: played,
    };
  });
  return {
    gameId: "STORY",
    selfPlayerId: "p0",
    hostPlayerId: "p0",
    canStart: false,
    canCancel: false,
    phase: "bidding",
    players,
    standings,
    minPlayers: 3,
    maxPlayers: 6,
    roundNumber: completedRounds + 1,
    totalRounds: 15,
    trumpCard: null,
    trumpSuit: null,
    turnPlayerId: "p1",
    dealerPlayerId: "p3",
    hand: [],
    legalCardIds: [],
    currentTrick: { leadSuit: null, plays: [], winningCardId: null },
    lastTrickWinnerId: null,
    unseen: { aces: 0, jokers: 0 },
    noMatchingBids: false,
    forbiddenBid: null,
    ...overrides,
  };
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
