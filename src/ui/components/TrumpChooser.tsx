import { SUITS, type Suit } from '../../game/types'

export function TrumpChooser({ onChooseTrump }: { onChooseTrump: (suit: Suit) => void }) {
  return (
    <div>
      <h2>You flipped a Wizard - choose trump</h2>
      <div className="bid-options">
        {SUITS.map((suit) => (
          <button key={suit} type="button" onClick={() => onChooseTrump(suit)}>
            {suit}
          </button>
        ))}
      </div>
    </div>
  )
}
