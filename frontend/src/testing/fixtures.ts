import {
  ACE_RANK,
  JOKER_RANK,
  SUITS,
  type Card,
  type GameState,
  type Player,
  type PlayerStanding,
  type RoundResult,
  type Suit,
} from "../game/types";
import { roundPoints } from "../game/scoring";

export const NAMES = [
  "Eugene",
  "Maximiliana Ruiz",
  "Bartholomew Finn",
  "Cy",
  "Dov",
  "Esperanza",
];

export const suited = (kind: Suit, rank: number): Card => ({
  id: `${kind}-${rank}`,
  kind,
  rank,
});
export const ace = (n: number): Card => ({
  id: `Ace-${n}`,
  kind: "Ace",
  rank: ACE_RANK,
});
export const joker = (n: number): Card => ({
  id: `Joker-${n}`,
  kind: "Joker",
  rank: JOKER_RANK,
});

export const DECK: Card[] = [
  ...SUITS.flatMap((kind) =>
    Array.from({ length: 13 }, (_, i) => suited(kind, i + 1)),
  ),
  ...[0, 1, 2, 3].map(ace),
  ...[0, 1, 2, 3].map(joker),
];

export function shuffled(seed: number): Card[] {
  const cards = [...DECK];
  let x = seed;
  for (let i = cards.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const j = x % (i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function legalCards(hand: Card[], leadSuit: Suit | null): Card[] {
  const following = hand.filter((card) => card.kind === leadSuit);
  if (following.length === 0) return hand;
  return hand.filter(
    (card) =>
      card.kind === leadSuit || card.kind === "Ace" || card.kind === "Joker",
  );
}

export function result(bid: number, tricksWon: number): RoundResult {
  return { bid, tricksWon, points: roundPoints(bid, tricksWon) };
}

export function makePlayers(
  count: number,
  player: (seat: number) => Partial<Player> = () => ({}),
): Player[] {
  return NAMES.slice(0, count).map((name, seat) => ({
    id: `p${seat}`,
    name,
    connected: true,
    bot: false,
    ready: true,
    ...player(seat),
  }));
}

export function makeStandings(
  players: Player[],
  standing: (seat: number) => Partial<PlayerStanding> = () => ({}),
): Record<string, PlayerStanding> {
  return Object.fromEntries(
    players.map((player, seat) => {
      const rounds = standing(seat).rounds ?? [];
      return [
        player.id,
        {
          playerId: player.id,
          score: rounds.reduce((sum, round) => sum + round.points, 0),
          bid: null,
          tricksWon: 0,
          rounds,
          ...standing(seat),
        },
      ];
    }),
  );
}

export function baseState(overrides: Partial<GameState> = {}): GameState {
  const players = overrides.players ?? makePlayers(3);
  return {
    gameId: "K7QX-92HM",
    selfPlayerId: "p0",
    hostPlayerId: "p0",
    canStart: false,
    canCancel: false,
    phase: "playing",
    players,
    standings: makeStandings(players),
    minPlayers: 3,
    maxPlayers: 6,
    roundNumber: 1,
    totalRounds: DECK.length / players.length,
    trumpCard: null,
    trumpSuit: null,
    turnPlayerId: null,
    dealerPlayerId: null,
    hand: [],
    legalCardIds: [],
    currentTrick: { leadSuit: null, plays: [], winningCardId: null },
    lastTrickWinnerId: null,
    unseen: { aces: 4, jokers: 4 },
    noMatchingBids: false,
    forbiddenBid: null,
    thinkingTimes: [],
    ...overrides,
  };
}
