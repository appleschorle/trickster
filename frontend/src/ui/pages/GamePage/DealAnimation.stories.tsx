import { useEffect, useState } from "react";
import { SUITS } from "../../../game/types";
import type { Card, GameState, PlayerStanding } from "../../../game/types";
import { GameView } from ".";

const NAMES = [
  "Eugene",
  "Maximiliana Ruiz",
  "Bartholomew Finn",
  "Cy",
  "Dov",
  "Esperanza",
];
const DECK: Card[] = SUITS.flatMap((kind) =>
  Array.from({ length: 13 }, (_, i) => ({
    id: `${kind}-${i + 1}`,
    kind,
    rank: i + 1,
  })),
);

function freshRound(
  count: number,
  roundNumber: number,
  deal: number,
): GameState {
  const players = NAMES.slice(0, count).map((name, seat) => ({
    id: `p${seat}`,
    name,
    connected: true,
    bot: seat > 0,
    ready: true,
  }));
  const standings: Record<string, PlayerStanding> = {};
  players.forEach((player) => {
    standings[player.id] = {
      playerId: player.id,
      score: 0,
      bid: null,
      tricksWon: 0,
      rounds: [],
    };
  });
  const offset = (deal * 7) % (DECK.length - roundNumber - 1);
  return {
    gameId: "STORY",
    selfPlayerId: "p0",
    hostPlayerId: "p0",
    canStart: false,
    canCancel: false,
    phase: "bidding",
    players,
    standings,
    minPlayers: 3,
    maxPlayers: 6,
    roundNumber,
    totalRounds: 60 / count,
    trumpCard: DECK[offset + roundNumber],
    trumpSuit: DECK[offset + roundNumber].kind as GameState["trumpSuit"],
    turnPlayerId: players[1].id,
    dealerPlayerId: players[count - 1].id,
    hand: DECK.slice(offset, offset + roundNumber),
    legalCardIds: [],
    currentTrick: { leadSuit: null, plays: [], winningCardId: null },
    lastTrickWinnerId: null,
    unseen: { aces: 4, jokers: 4 },
    noMatchingBids: false,
    forbiddenBid: null,
  };
}

function Replay({
  count,
  rounds,
}: {
  count: number;
  rounds: [number, number];
}) {
  const [deal, setDeal] = useState(0);
  useEffect(() => {
    const timer = window.setTimeout(() => setDeal((n) => n + 1), 3500);
    return () => window.clearTimeout(timer);
  }, [deal]);
  const roundNumber = rounds[deal % 2];
  return (
    <>
      <button
        type="button"
        className="ghost-button"
        style={{ margin: 12 }}
        onClick={() => setDeal((n) => n + 1)}
      >
        Deal again
      </button>
      <GameView
        state={freshRound(count, roundNumber, deal)}
        status="connected"
        error={null}
        onShowRules={() => {}}
      />
    </>
  );
}

export const ThreePlayers = () => <Replay count={3} rounds={[12, 13]} />;
export const SixPlayers = () => <Replay count={6} rounds={[5, 6]} />;
