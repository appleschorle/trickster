import type { Suit } from '../../game/types'
import { SUIT_PATHS } from './PlayingCard/cardPaths'

const CROWN_PATH = 'M3 18h18l-2-10-5 4-2-7-2 7-5-4z'

export function SuitIcon({ suit, size = 20 }: { suit: Suit; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={SUIT_PATHS[suit]} fill={`var(--${suit.toLowerCase()}-icon, var(--${suit.toLowerCase()}))`} />
    </svg>
  )
}

export function AllSuitsIcon({ size = 10 }: { size?: number }) {
  return (
    <span className="all-suits" aria-hidden="true">
      {(['Clubs', 'Diamonds', 'Hearts', 'Spades'] as const).map((suit) => (
        <SuitIcon key={suit} suit={suit} size={size} />
      ))}
    </span>
  )
}

export function CrownIcon({ size = 20, filled = false }: { size?: number; filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={filled ? 1.5 : 2}
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={CROWN_PATH} />
    </svg>
  )
}

export function BackIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 6l-6 6 6 6" />
    </svg>
  )
}

export function BlockedBadge() {
  return (
    <span className="blocked-badge" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <circle cx="12" cy="12" r="8" />
        <path d="M6.5 6.5l11 11" />
      </svg>
    </span>
  )
}
