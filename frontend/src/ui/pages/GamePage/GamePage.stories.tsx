import { ACE_RANK, JOKER_RANK, SUITS } from "../../../game/types";
import type {
  Card,
  GamePhase,
  GameState,
  PlayerStanding,
  Suit,
  TrickPlay,
} from "../../../game/types";
import { useState } from "react";
import { GameView } from ".";
import { setHandLayout, type HandLayout } from "./handLayout";

const NAMES = [
  "Eugene",
  "Maximiliana Ruiz",
  "Bartholomew Finn",
  "Cy",
  "Dov",
  "Esperanza",
];
const DECK: Card[] = [
  ...SUITS.flatMap((kind) =>
    Array.from({ length: 13 }, (_, i) => ({
      id: `${kind}-${i + 1}`,
      kind,
      rank: i + 1,
    })),
  ),
  ...[0, 1, 2, 3].map((n): Card => ({
    id: `Ace-${n}`,
    kind: "Ace",
    rank: ACE_RANK,
  })),
  ...[0, 1, 2, 3].map((n): Card => ({
    id: `Joker-${n}`,
    kind: "Joker",
    rank: JOKER_RANK,
  })),
];

function shuffled(seed: number): Card[] {
  const cards = [...DECK];
  let x = seed;
  for (let i = cards.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const j = x % (i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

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
  const totalRounds = DECK.length / count;
  const players = NAMES.slice(0, count).map((name, seat) => ({
    id: `p${seat}`,
    name,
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
    trumpCard && trumpCard.kind !== "Ace" && trumpCard.kind !== "Joker"
      ? trumpCard.kind
      : null;
  const leader = 1;
  const plays: TrickPlay[] = Array.from({ length: played }, (_, i) => {
    const seat = (leader + i) % count;
    return { playerId: players[seat].id, card: hands[seat][0] };
  });
  const turnSeat = myTurn ? 0 : (leader + played) % count;
  const leadSuit =
    plays
      .map((play) => play.card.kind)
      .find((kind): kind is Suit => SUITS.includes(kind as Suit)) ?? null;
  const hand = phase === "lobby" ? [] : hands[0];
  const legal = hand.filter(
    (card) =>
      !leadSuit ||
      card.kind === leadSuit ||
      card.kind === "Ace" ||
      card.kind === "Joker",
  );
  const canFollow = hand.some((card) => card.kind === leadSuit);
  const standings: Record<string, PlayerStanding> = {};
  players.forEach((player, seat) => {
    const rounds = Array.from({ length: roundNumber - 1 }, (_, i) => {
      const bid = (seat + i) % 3;
      const tricksWon = (seat * 2 + i) % 4 === 0 ? bid + 1 : bid;
      return {
        bid,
        tricksWon,
        points: bid === tricksWon ? 20 + 10 * bid : -10,
      };
    });
    standings[player.id] = {
      playerId: player.id,
      score: rounds.reduce((sum, round) => sum + round.points, 0),
      bid:
        phase === "lobby" || phase === "choosing-trump"
          ? null
          : phase === "bidding" && seat < turnSeat
            ? null
            : seat % 3,
      tricksWon: phase === "playing" ? seat % 2 : 0,
      rounds,
    };
  });
  return {
    gameId: "STORY",
    selfPlayerId: "p0",
    hostPlayerId: "p0",
    canStart: phase === "lobby",
    canCancel: true,
    phase,
    players,
    standings,
    minPlayers: 3,
    maxPlayers: 6,
    roundNumber,
    totalRounds,
    trumpCard,
    trumpSuit,
    turnPlayerId:
      phase === "playing" || phase === "bidding" ? players[turnSeat].id : null,
    dealerPlayerId: players[0].id,
    hand,
    legalCardIds: (myTurn && canFollow ? legal : hand).map((card) => card.id),
    currentTrick: { leadSuit, plays, winningCardId: plays[0]?.card.id ?? null },
    lastTrickWinnerId: null,
    unseen: { aces: 4, jokers: 4 },
    noMatchingBids: true,
    forbiddenBid: myTurn && phase === "bidding" ? 1 : null,
  };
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
