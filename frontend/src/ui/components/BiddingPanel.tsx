import { useState } from 'react'

export function BiddingPanel({ roundNumber, onSubmitBid }: { roundNumber: number; onSubmitBid: (bid: number) => void }) {
  const [bid, setBid] = useState(0)
  const clamp = (value: number) => Math.min(roundNumber, Math.max(0, Math.trunc(value) || 0))

  return (
    <div className="action-panel">
      <div className="action-text">
        <span className="card-title">How many tricks will you win?</span>
        <span className="muted small">Between 0 and {roundNumber}</span>
      </div>
      <div className="bid-stepper">
        <button type="button" className="ghost-button step" aria-label="Bid one less" onClick={() => setBid(clamp(bid - 1))} disabled={bid <= 0}>
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          className="text-input bid-input"
          aria-label={`Your bid, 0 to ${roundNumber}`}
          min={0}
          max={roundNumber}
          value={bid}
          onChange={(event) => setBid(clamp(Number(event.target.value)))}
        />
        <button type="button" className="ghost-button step" aria-label="Bid one more" onClick={() => setBid(clamp(bid + 1))} disabled={bid >= roundNumber}>
          +
        </button>
        <button type="button" className="primary-button" onClick={() => onSubmitBid(bid)}>
          Bid {bid}
        </button>
      </div>
    </div>
  )
}
