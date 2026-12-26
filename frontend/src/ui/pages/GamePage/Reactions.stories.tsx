import { useEffect } from "react";
import {
  REACTIONS,
  emitReaction,
  type ReactionId,
} from "../../../game/reactions";
import type { GameState } from "../../../game/types";
import {
  ace,
  baseState,
  makePlayers,
  makeStandings,
  NAMES,
  suited,
} from "../../../testing/fixtures";
import { GameView } from ".";
import { ReactionLayer, ReactionTray } from "./Reactions";

const PLAYED = [suited("Hearts", 9), suited("Hearts", 12), suited("Spades", 4)];
const HAND = [
  suited("Hearts", 3),
  suited("Clubs", 11),
  suited("Diamonds", 7),
  ace(1),
];

function table(): GameState {
  const players = makePlayers(6, (seat) => ({ bot: seat > 2 }));
  return baseState({
    canCancel: true,
    players,
    standings: makeStandings(players, (seat) => ({
      score: 40 + seat * 10,
      bid: seat % 3,
      tricksWon: seat % 2,
    })),
    roundNumber: 4,
    trumpCard: suited("Diamonds", 5),
    trumpSuit: "Diamonds",
    turnPlayerId: "p4",
    dealerPlayerId: "p0",
    hand: HAND,
    legalCardIds: HAND.map((card) => card.id),
    currentTrick: {
      leadSuit: "Hearts",
      plays: PLAYED.map((card, i) => ({ playerId: players[i + 1].id, card })),
      winningCardId: "Hearts-12",
    },
    unseen: { aces: 3, jokers: 4 },
  });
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
      ["p0", "hurry"],
      ["p5", "yellow"],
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
