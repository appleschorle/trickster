import { useState } from 'react'

interface BiddingPanelProps {
  roundNumber: number
  onSubmitBid: (bid: number) => void
}

export function BiddingPanel({ roundNumber, onSubmitBid }: BiddingPanelProps) {
  const [bid, setBid] = useState(0)
  const clamp = (value: number) => Math.min(roundNumber, Math.max(0, Math.trunc(value) || 0))

  return (
    <div className="bidding">
      <h2>How many tricks will you win?</h2>
      <div className="bid-stepper">
        <button type="button" aria-label="Bid one less" onClick={() => setBid(clamp(bid - 1))} disabled={bid <= 0}>
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          aria-label={`Your bid, 0 to ${roundNumber}`}
          min={0}
          max={roundNumber}
          value={bid}
          onChange={(event) => setBid(clamp(Number(event.target.value)))}
        />
        <button type="button" aria-label="Bid one more" onClick={() => setBid(clamp(bid + 1))} disabled={bid >= roundNumber}>
          +
        </button>
        <button type="button" className="bid-submit" onClick={() => onSubmitBid(bid)}>
          Bid {bid}
        </button>
      </div>
      <p className="status-line">Between 0 and {roundNumber}</p>
    </div>
  )
}
