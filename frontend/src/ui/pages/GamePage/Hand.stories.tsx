import type { Card, GamePhase, GameState, Suit } from "../../../game/types";
import { ACE_RANK, JOKER_RANK } from "../../../game/types";
import { useState } from "react";
import { Hand } from "./Hand";
import { setHandLayout, type HandLayout } from "./handLayout";

const suited = (kind: Suit, rank: number): Card => ({
  id: `${kind}-${rank}`,
  kind,
  rank,
});
const ace = (n: number): Card => ({
  id: `Ace-${n}`,
  kind: "Ace",
  rank: ACE_RANK,
});
const joker = (n: number): Card => ({
  id: `Joker-${n}`,
  kind: "Joker",
  rank: JOKER_RANK,
});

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
  const legal = hand.filter(
    (card) =>
      !leadSuit ||
      card.kind === leadSuit ||
      card.kind === "Ace" ||
      card.kind === "Joker",
  );
  const followable = legal.some((card) => card.kind === leadSuit);
  return {
    gameId: "STORY",
    selfPlayerId: "p0",
    hostPlayerId: "p0",
    canStart: false,
    canCancel: false,
    phase,
    players: [
      { id: "p0", name: "Eugene", connected: true, bot: false, ready: true },
      { id: "p1", name: "Ada", connected: true, bot: true, ready: true },
      { id: "p2", name: "Cy", connected: true, bot: true, ready: true },
    ],
    standings: {},
    minPlayers: 3,
    maxPlayers: 6,
    roundNumber: hand.length,
    totalRounds: 20,
    trumpCard: suited("Diamonds", 5),
    trumpSuit: "Diamonds",
    turnPlayerId: myTurn ? "p0" : "p1",
    dealerPlayerId: "p2",
    hand,
    legalCardIds: (followable ? legal : hand).map((card) => card.id),
    currentTrick: { leadSuit, plays: [], winningCardId: null },
    lastTrickWinnerId: null,
    unseen: { aces: 4, jokers: 4 },
    noMatchingBids: false,
    forbiddenBid: null,
  };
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
    <main className="game-main">
      <Hand state={state} onPlayCard={() => {}} />
    </main>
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
export const AllGoldenAces = () => (
  <Frame
    state={handState([0, 1, 2, 3].map(ace), "playing", { myTurn: true })}
  />
);
