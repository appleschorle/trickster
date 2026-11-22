interface BiddingPanelProps {
  roundNumber: number
  onSubmitBid: (bid: number) => void
}

export function BiddingPanel({ roundNumber, onSubmitBid }: BiddingPanelProps) {
  const options = Array.from({ length: roundNumber + 1 }, (_, bid) => bid)

  return (
    <div>
      <h2>How many tricks will you win?</h2>
      <div className="bid-options">
        {options.map((bid) => (
          <button key={bid} type="button" onClick={() => onSubmitBid(bid)}>
            {bid}
          </button>
        ))}
      </div>
    </div>
  )
}
