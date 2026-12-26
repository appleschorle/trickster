import { isSuit } from "../../../game/types";
import type {
  GamePhase,
  GameState,
  Suit,
  TrickPlay,
} from "../../../game/types";
import { useEffect, useState } from "react";
import {
  baseState,
  legalCards,
  makePlayers,
  makeStandings,
  shuffled,
} from "../../../testing/fixtures";
import { GameView } from ".";
import { setHandLayout, type HandLayout } from "./handLayout";

interface Setup {
  players: number;
  phase: GamePhase;
  roundNumber: number;
  played?: number;
  myTurn?: boolean;
}

function gameState({
  players: count,
  phase,
  roundNumber,
  played = 0,
  myTurn = false,
}: Setup): GameState {
  const players = makePlayers(count, (seat) => ({
    connected: seat !== 2,
    bot: seat >= 3,
    ready: phase !== "lobby" || seat % 2 === 0,
  }));
  const deck = shuffled(roundNumber * 7 + count);
  const hands = players.map((_, seat) =>
    deck.slice(seat * roundNumber, (seat + 1) * roundNumber),
  );
  const trumpCard =
    phase === "lobby" ? null : (deck[count * roundNumber] ?? null);
  const trumpSuit: Suit | null =
    trumpCard && isSuit(trumpCard.kind) ? trumpCard.kind : null;
  const leader = 1;
  const plays: TrickPlay[] = Array.from({ length: played }, (_, i) => {
    const seat = (leader + i) % count;
    return { playerId: players[seat].id, card: hands[seat][0] };
  });
  const turnSeat = myTurn ? 0 : (leader + played) % count;
  const leadSuit =
    plays.map((play) => play.card.kind).find((kind) => isSuit(kind)) ?? null;
  const hand = phase === "lobby" ? [] : hands[0];
  const standings = makeStandings(players, (seat) => ({
    rounds: Array.from({ length: roundNumber - 1 }, (_, i) => {
      const bid = (seat + i) % 3;
      const tricksWon = (seat * 2 + i) % 4 === 0 ? bid + 1 : bid;
      return {
        bid,
        tricksWon,
        points: bid === tricksWon ? 20 + 10 * bid : -10,
      };
    }),
    bid:
      phase === "lobby" || phase === "choosing-trump"
        ? null
        : phase === "bidding" && seat < turnSeat
          ? null
          : seat % 3,
    tricksWon: phase === "playing" ? seat % 2 : 0,
  }));
  return baseState({
    canStart: phase === "lobby",
    canCancel: true,
    phase,
    players,
    standings,
    roundNumber,
    trumpCard,
    trumpSuit,
    turnPlayerId:
      phase === "playing" || phase === "bidding" ? players[turnSeat].id : null,
    dealerPlayerId: players[0].id,
    hand,
    legalCardIds: (myTurn ? legalCards(hand, leadSuit) : hand).map(
      (card) => card.id,
    ),
    currentTrick: { leadSuit, plays, winningCardId: plays[0]?.card.id ?? null },
    noMatchingBids: true,
    forbiddenBid: myTurn && phase === "bidding" ? 1 : null,
  });
}

interface PageProps {
  setup: Setup;
  layout?: HandLayout;
  phonePanel?: number;
}

function Page({ setup, layout = "overlap", phonePanel }: PageProps) {
  useState(() => setHandLayout(layout));
  return (
    <GameView
      state={gameState(setup)}
      status="connected"
      error={null}
      onShowRules={() => {}}
      phonePanel={phonePanel}
    />
  );
}

export const YourTurnThreeFullHandSpread = () => (
  <Page
    layout="spread"
    setup={{
      players: 3,
      phase: "playing",
      roundNumber: 20,
      played: 2,
      myTurn: true,
    }}
  />
);

export const WaitingRoomSix = () => (
  <Page setup={{ players: 6, phase: "lobby", roundNumber: 1 }} />
);
export const YourBidSix = () => (
  <Page
    setup={{ players: 6, phase: "bidding", roundNumber: 4, myTurn: true }}
  />
);
export const OthersBiddingFour = () => (
  <Page setup={{ players: 4, phase: "bidding", roundNumber: 6 }} />
);
export const YourTurnThreeFullHand = () => (
  <Page
    setup={{
      players: 3,
      phase: "playing",
      roundNumber: 20,
      played: 2,
      myTurn: true,
    }}
  />
);
export const WaitingSixMidRound = () => (
  <Page setup={{ players: 6, phase: "playing", roundNumber: 8, played: 2 }} />
);
export const YourTurnSix = () => (
  <Page
    setup={{
      players: 6,
      phase: "playing",
      roundNumber: 10,
      played: 5,
      myTurn: true,
    }}
  />
);
export const PhoneScoresPanel = () => (
  <Page
    phonePanel={1}
    setup={{
      players: 6,
      phase: "playing",
      roundNumber: 10,
      played: 5,
      myTurn: true,
    }}
  />
);
export const PhoneMenuPanel = () => (
  <Page
    phonePanel={2}
    setup={{ players: 6, phase: "playing", roundNumber: 10, played: 3 }}
  />
);

function ZenPage() {
  useEffect(() => {
    document.documentElement.setAttribute("data-zen", "");
    return () => document.documentElement.removeAttribute("data-zen");
  }, []);
  return (
    <Page
      setup={{
        players: 4,
        phase: "playing",
        roundNumber: 6,
        played: 2,
        myTurn: true,
      }}
    />
  );
}
export const ZenMode = () => <ZenPage />;

function ChristmasPage({ theme }: { theme: "light" | "dark" }) {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.skin = "christmas";
    root.dataset.theme = theme;
    return () => {
      root.dataset.skin = "classic";
    };
  }, [theme]);
  return (
    <Page
      setup={{
        players: 4,
        phase: "playing",
        roundNumber: 6,
        played: 2,
        myTurn: true,
      }}
    />
  );
}
export const ChristmasLight = () => <ChristmasPage theme="light" />;
export const ChristmasDark = () => <ChristmasPage theme="dark" />;
