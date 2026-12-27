export type Suit = "Hearts" | "Diamonds" | "Clubs" | "Spades";

export const SUITS: readonly Suit[] = ["Hearts", "Diamonds", "Clubs", "Spades"];

export type CardKind = Suit | "Ace" | "Joker";

export const ACE_RANK = 14;
export const JOKER_RANK = 0;

export type CardType = { kind: CardKind; rank: number };

export type Card = CardType & { id: string };

export function isSuit(kind: CardKind): kind is Suit {
  return (SUITS as readonly CardKind[]).includes(kind);
}

export interface Player {
  id: string;
  name: string;
  connected: boolean;
  bot: boolean;
  ready: boolean;
}

export interface TrickPlay {
  playerId: string;
  card: Card;
}

export interface Trick {
  leadSuit: Suit | null;
  plays: TrickPlay[];
  winningCardId: string | null;
}

export type GamePhase =
  | "lobby"
  | "choosing-trump"
  | "bidding"
  | "playing"
  | "trick-complete"
  | "round-scored"
  | "finished";

export interface RoundResult {
  bid: number;
  tricksWon: number;
  points: number;
}

export interface PlayerStanding {
  playerId: string;
  score: number;
  bid: number | null;
  tricksWon: number;
  rounds: RoundResult[];
}

export interface ThinkingTime {
  playerId: string;
  totalMs: number;
  moves: number;
}

export interface GameState {
  gameId: string;
  selfPlayerId: string;
  hostPlayerId: string;
  canStart: boolean;
  canCancel: boolean;
  phase: GamePhase;
  players: Player[];
  standings: Record<string, PlayerStanding>;
  minPlayers: number;
  maxPlayers: number;
  roundNumber: number;
  totalRounds: number;
  trumpCard: Card | null;
  trumpSuit: Suit | null;
  turnPlayerId: string | null;
  dealerPlayerId: string | null;
  hand: Card[];
  legalCardIds: string[];
  currentTrick: Trick;
  lastTrickWinnerId: string | null;
  unseen: { aces: number; jokers: number };
  noMatchingBids: boolean;
  forbiddenBid: number | null;
  thinkingTimes: ThinkingTime[];
}
