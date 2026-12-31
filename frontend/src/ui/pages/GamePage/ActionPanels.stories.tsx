import type { ReactNode } from "react";
import { baseState, shuffled } from "../../../testing/fixtures";
import { StoryFrame } from "./StoryFrame";
import { BiddingPanel } from "./BiddingPanel";
import { Hand } from "./Hand";
import { TrumpChooser } from "./TrumpChooser";

function Frame({ children }: { children: ReactNode }) {
  return (
    <StoryFrame>
      <Hand
        state={baseState({ phase: "bidding", hand: shuffled(7).slice(0, 5) })}
        action={children}
        onPlayCard={() => {}}
      />
    </StoryFrame>
  );
}

const bid = (
  roundNumber: number,
  forbiddenBid: number | null,
  bidsSoFar: { name: string; bid: number }[] = [],
) => (
  <Frame>
    <BiddingPanel
      roundNumber={roundNumber}
      forbiddenBid={forbiddenBid}
      bidsSoFar={bidsSoFar}
      onSubmitBid={() => {}}
    />
  </Frame>
);

export const ChooseTrump = () => (
  <Frame>
    <TrumpChooser onChooseTrump={() => {}} />
  </Frame>
);
export const BidFirst = () => bid(5, null);
export const BidAfterOthers = () =>
  bid(5, null, [
    { name: "Ada", bid: 2 },
    { name: "Maximiliana Ruiz", bid: 0 },
  ]);
export const LastBidCannotMatch = () =>
  bid(3, 1, [
    { name: "Ada", bid: 1 },
    { name: "Cy", bid: 1 },
  ]);
export const ZeroIsForbidden = () =>
  bid(2, 0, [
    { name: "Ada", bid: 1 },
    { name: "Cy", bid: 1 },
  ]);
export const SingleCardRound = () => bid(1, null);
