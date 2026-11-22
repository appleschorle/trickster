export type Suit = 'Hearts' | 'Diamonds' | 'Clubs' | 'Spades'

export const SUITS: readonly Suit[] = ['Hearts', 'Diamonds', 'Clubs', 'Spades']

export type Card =
  | { id: string; kind: 'Standard'; suit: Suit; rank: number }
  | { id: string; kind: 'Wizard' }
  | { id: string; kind: 'Jester' }

export interface Player {
  id: string
  name: string
  connected: boolean
}

export interface TrickPlay {
  playerId: string
  card: Card
}

export interface Trick {
  leadSuit: Suit | null
  plays: TrickPlay[]
}

export type GamePhase = 'lobby' | 'choosing-trump' | 'bidding' | 'playing' | 'round-scored' | 'finished'

export interface PlayerStanding {
  playerId: string
  score: number
  bid: number | null
  tricksWon: number
}

export interface GameState {
  gameId: string
  selfPlayerId: string
  hostPlayerId: string
  canStart: boolean
  phase: GamePhase
  players: Player[]
  standings: Record<string, PlayerStanding>
  roundNumber: number
  trumpSuit: Suit | null
  turnPlayerId: string | null
  dealerPlayerId: string | null
  hand: Card[]
  legalCardIds: string[]
  currentTrick: Trick
  lastTrickWinnerId: string | null
}
