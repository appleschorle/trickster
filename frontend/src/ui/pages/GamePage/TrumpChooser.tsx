import { SUITS, type Suit } from '../../../game/types'
import { suitPlural } from '../../components/PlayingCard/cardLabel'
import { SuitIcon } from '../../components/Icons'

export function TrumpChooser({ onChooseTrump }: { onChooseTrump: (suit: Suit) => void }) {
  return (
    <div className="action-panel">
      <div className="action-text">
        <span className="card-title">A Golden Ace was flipped</span>
        <span className="muted small">You're the dealer — choose trump</span>
      </div>
      <div className="suit-options">
        {SUITS.map((suit) => (
          <button key={suit} type="button" className="ghost-button" onClick={() => onChooseTrump(suit)}>
            <SuitIcon suit={suit} />
            {suitPlural(suit)}
          </button>
        ))}
      </div>
    </div>
  )
}
