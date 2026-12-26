import type { ReactNode } from "react";
import type { GameState, Suit } from "../../../game/types";
import { BiddingPanel } from "./BiddingPanel";
import { TrumpChooser } from "./TrumpChooser";

export function tableAction(
  state: GameState,
  onChooseTrump: (suit: Suit) => void,
  onSubmitBid: (bid: number) => void,
): ReactNode {
  const isDealer = state.dealerPlayerId === state.selfPlayerId;
  const isMyTurn = state.turnPlayerId === state.selfPlayerId;
  if (state.phase === "choosing-trump" && isDealer)
    return <TrumpChooser onChooseTrump={onChooseTrump} />;
  if (state.phase === "bidding" && isMyTurn)
    return (
      <BiddingPanel
        key={state.roundNumber}
        roundNumber={state.roundNumber}
        forbiddenBid={state.forbiddenBid}
        bidsSoFar={state.players.flatMap((player) => {
          const bid = state.standings[player.id]?.bid;
          return bid === null || bid === undefined
            ? []
            : [{ name: player.name, bid }];
        })}
        onSubmitBid={onSubmitBid}
      />
    );
  return null;
}
