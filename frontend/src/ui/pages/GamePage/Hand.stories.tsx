import type { Card, GamePhase, GameState, Suit } from "../../../game/types";
import {
  ace,
  baseState,
  joker,
  legalCards,
  makePlayers,
  suited,
} from "../../../testing/fixtures";
import { useState } from "react";
import { StoryFrame } from "./StoryFrame";
import { Hand } from "./Hand";
import { setHandLayout, type HandLayout } from "./handLayout";

const SMALL_HAND: Card[] = [
  suited("Hearts", 9),
  suited("Hearts", 3),
  suited("Spades", 12),
  ace(0),
  joker(1),
];

const FULL_HAND: Card[] = [
  ...[13, 10, 7, 2].map((rank) => suited("Hearts", rank)),
  ...[11, 8, 4].map((rank) => suited("Diamonds", rank)),
  ...[12, 9, 5, 1].map((rank) => suited("Clubs", rank)),
  ...[6, 3].map((rank) => suited("Spades", rank)),
  ...[0, 1, 2].map(ace),
  ...[0, 1, 2, 3].map(joker),
];

function handState(
  hand: Card[],
  phase: GamePhase,
  options: { myTurn?: boolean; leadSuit?: Suit } = {},
): GameState {
  const { myTurn = false, leadSuit = null } = options;
  return baseState({
    phase,
    players: makePlayers(3, (seat) => ({ bot: seat > 0 })),
    roundNumber: hand.length,
    trumpCard: suited("Diamonds", 5),
    trumpSuit: "Diamonds",
    turnPlayerId: myTurn ? "p0" : "p1",
    dealerPlayerId: "p2",
    hand,
    legalCardIds: legalCards(hand, leadSuit).map((card) => card.id),
    currentTrick: { leadSuit, plays: [], winningCardId: null },
  });
}

function Frame({
  state,
  layout = "overlap",
}: {
  state: GameState;
  layout?: HandLayout;
}) {
  useState(() => setHandLayout(layout));
  return (
    <StoryFrame>
      <Hand state={state} onPlayCard={() => {}} />
    </StoryFrame>
  );
}

export const Bidding = () => <Frame state={handState(SMALL_HAND, "bidding")} />;
export const WaitingForTurn = () => (
  <Frame state={handState(SMALL_HAND, "playing")} />
);
export const YourLead = () => (
  <Frame state={handState(SMALL_HAND, "playing", { myTurn: true })} />
);
export const YourTurnMustFollow = () => (
  <Frame
    state={handState(SMALL_HAND, "playing", {
      myTurn: true,
      leadSuit: "Hearts",
    })}
  />
);
export const YourTurnCannotFollow = () => (
  <Frame
    state={handState(SMALL_HAND, "playing", {
      myTurn: true,
      leadSuit: "Clubs",
    })}
  />
);
export const FullHandWaiting = () => (
  <Frame state={handState(FULL_HAND, "playing")} />
);
export const FullHandYourTurn = () => (
  <Frame
    state={handState(FULL_HAND, "playing", {
      myTurn: true,
      leadSuit: "Spades",
    })}
  />
);
export const FullHandYourTurnSpread = () => (
  <Frame
    layout="spread"
    state={handState(FULL_HAND, "playing", {
      myTurn: true,
      leadSuit: "Spades",
    })}
  />
);
export const SmallHandSpread = () => (
  <Frame layout="spread" state={handState(SMALL_HAND, "playing")} />
);
export const LastCard = () => (
  <Frame state={handState([suited("Clubs", 7)], "playing", { myTurn: true })} />
);
export const FullHandAllPlayable = () => (
  <Frame state={handState(FULL_HAND, "playing", { myTurn: true })} />
);
export const AllAces = () => (
  <Frame
    state={handState([0, 1, 2, 3].map(ace), "playing", { myTurn: true })}
  />
);
