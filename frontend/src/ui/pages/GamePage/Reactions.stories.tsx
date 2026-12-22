import { useEffect } from "react";
import {
  REACTIONS,
  emitReaction,
  type ReactionId,
} from "../../../game/reactions";
import type {
  Card,
  GameState,
  PlayerStanding,
  TrickPlay,
} from "../../../game/types";
import { GameView } from ".";
import { ReactionLayer, ReactionTray } from "./Reactions";

const NAMES = ["Eugene", "Ada", "Bartholomew", "Cy", "Dov", "Esperanza"];
const PLAYED: Card[] = [
  { id: "Hearts-9", kind: "Hearts", rank: 9 },
  { id: "Hearts-12", kind: "Hearts", rank: 12 },
  { id: "Spades-4", kind: "Spades", rank: 4 },
];
const HAND: Card[] = [
  { id: "Hearts-3", kind: "Hearts", rank: 3 },
  { id: "Clubs-11", kind: "Clubs", rank: 11 },
  { id: "Diamonds-7", kind: "Diamonds", rank: 7 },
  { id: "Ace-1", kind: "Ace", rank: 14 },
];

function table(): GameState {
  const players = NAMES.map((name, seat) => ({
    id: `p${seat}`,
    name,
    connected: true,
    bot: seat > 2,
    ready: true,
  }));
  const standings: Record<string, PlayerStanding> = {};
  players.forEach((player, seat) => {
    standings[player.id] = {
      playerId: player.id,
      score: 40 + seat * 10,
      bid: seat % 3,
      tricksWon: seat % 2,
      rounds: [],
    };
  });
  const plays: TrickPlay[] = PLAYED.map((card, i) => ({
    playerId: players[i + 1].id,
    card,
  }));
  return {
    gameId: "STORY",
    selfPlayerId: "p0",
    hostPlayerId: "p0",
    canStart: false,
    canCancel: true,
    phase: "playing",
    players,
    standings,
    minPlayers: 3,
    maxPlayers: 6,
    roundNumber: 4,
    totalRounds: 10,
    trumpCard: { id: "Diamonds-5", kind: "Diamonds", rank: 5 },
    trumpSuit: "Diamonds",
    turnPlayerId: "p4",
    dealerPlayerId: "p0",
    hand: HAND,
    legalCardIds: HAND.map((card) => card.id),
    currentTrick: { leadSuit: "Hearts", plays, winningCardId: "Hearts-12" },
    lastTrickWinnerId: null,
    unseen: { aces: 3, jokers: 4 },
    noMatchingBids: false,
    forbiddenBid: null,
  };
}

let seq = 0;

function useIncomingReactions(everyMs: number) {
  useEffect(() => {
    const timer = window.setInterval(() => {
      const playerId = `p${Math.floor(Math.random() * NAMES.length)}`;
      const reaction =
        REACTIONS[Math.floor(Math.random() * REACTIONS.length)].id;
      emitReaction({ seq: ++seq, playerId, reaction });
    }, everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
}

const echo = (reaction: ReactionId) =>
  emitReaction({ seq: ++seq, playerId: "p0", reaction });

export const LiveTable = () => {
  useIncomingReactions(450);
  return (
    <GameView
      state={table()}
      status="connected"
      error={null}
      onShowRules={() => {}}
    />
  );
};

const FROZEN = `
.reaction-float { animation-play-state: paused !important; }
.reaction-float:nth-child(3n + 1) { animation-delay: -0.45s !important; }
.reaction-float:nth-child(3n + 2) { animation-delay: -0.9s !important; }
.reaction-float:nth-child(3n + 3) { animation-delay: -1.35s !important; }
`;

export const FrozenMidFlight = () => {
  useEffect(() => {
    const burst: [string, ReactionId][] = [
      ["p1", "clap"],
      ["p2", "fire"],
      ["p3", "wow"],
      ["p0", "thumbs"],
      ["p5", "phew"],
      ["p4", "cards"],
    ];
    const timer = window.setTimeout(() => {
      for (const [playerId, reaction] of burst)
        emitReaction({ seq: ++seq, playerId, reaction });
    }, 100);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <>
      <style>{FROZEN}</style>
      <GameView
        state={table()}
        status="connected"
        error={null}
        onShowRules={() => {}}
      />
    </>
  );
};

export const TrayOpen = () => {
  const state = table();
  return (
    <div style={{ minHeight: "100vh" }}>
      <ReactionLayer state={state} />
      <ReactionTray initiallyOpen onSend={echo} />
    </div>
  );
};
