import { Fragment, useState } from "react";

export function BiddingPanel({
  roundNumber,
  forbiddenBid,
  bidsSoFar,
  onSubmitBid,
}: {
  roundNumber: number;
  forbiddenBid: number | null;
  bidsSoFar: { name: string; bid: number }[];
  onSubmitBid: (bid: number) => void;
}) {
  const total = bidsSoFar.reduce((sum, entry) => sum + entry.bid, 0);
  const [bid, setBid] = useState(forbiddenBid === 0 ? 1 : 0);
  const forbidden = bid === forbiddenBid;
  const clamp = (value: number) =>
    Math.min(roundNumber, Math.max(0, Math.trunc(value) || 0));

  return (
    <div className="action-panel">
      <div className="action-text">
        <span className="card-title">How many tricks will you win?</span>
        <span className="muted small">
          Between 0 and {roundNumber}
          {forbiddenBid !== null &&
            ` — not ${forbiddenBid}, or the bids would match the tricks`}
        </span>
        <span className="small bids-so-far">
          {bidsSoFar.length === 0 ? (
            "You bid first"
          ) : (
            <>
              Others bid {total} of {roundNumber} tricks:{" "}
              {bidsSoFar.map((entry, index) => (
                <Fragment key={entry.name}>
                  {index > 0 && " · "}
                  <span className="bid-entry">
                    {entry.name} {entry.bid}
                  </span>
                </Fragment>
              ))}
            </>
          )}
        </span>
      </div>
      <div className="bid-stepper">
        <button
          type="button"
          className="ghost-button step"
          aria-label="Bid one less"
          onClick={() => setBid(clamp(bid - 1))}
          disabled={bid <= 0}
        >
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
        <button
          type="button"
          className="ghost-button step"
          aria-label="Bid one more"
          onClick={() => setBid(clamp(bid + 1))}
          disabled={bid >= roundNumber}
        >
          +
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={() => onSubmitBid(bid)}
          disabled={forbidden}
        >
          {forbidden ? `Can't bid ${bid}` : `Bid ${bid}`}
        </button>
      </div>
    </div>
  );
}
