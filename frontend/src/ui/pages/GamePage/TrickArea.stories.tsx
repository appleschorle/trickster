import { useEffect, useState } from "react";
import type {
  Card,
  GamePhase,
  GameState,
  PlayerStanding,
  TrickPlay,
} from "../../../game/types";
import { BiddingPanel } from "./BiddingPanel";
import { TrickArea } from "./TrickArea";

const NAMES = ["Eugene", "Ada", "Bartholomew", "Cy", "Dov", "Esperanza"];
const CARDS: Card[] = [
  { id: "h9", kind: "Hearts", rank: 9 },
  { id: "h12", kind: "Hearts", rank: 12 },
  { id: "s4", kind: "Spades", rank: 4 },
  { id: "h3", kind: "Hearts", rank: 3 },
  { id: "Ace-2", kind: "Ace", rank: 14 },
  { id: "Joker-0", kind: "Joker", rank: 0 },
];

function points(bid: number, tricksWon: number): number {
  return bid === tricksWon ? 20 + 10 * bid : -10 * Math.abs(bid - tricksWon);
}

function tableState(
  count: number,
  phase: GamePhase,
  playCount = 0,
  turnSeat = 0,
): GameState {
  const players = NAMES.slice(0, count).map((name, seat) => ({
    id: `p${seat}`,
    name,
    connected: true,
    bot: seat > 0,
    ready: true,
  }));
  const roundNumber = 4;
  const standings: Record<string, PlayerStanding> = {};
  players.forEach((player, seat) => {
    const bid = (seat * 3 + 1) % 4;
    const tricksWon = seat % 3 === 1 ? Math.max(0, bid - 1) : bid;
    const rounds =
      phase === "round-scored"
        ? [{ bid, tricksWon, points: points(bid, tricksWon) }]
        : [];
    standings[player.id] = {
      playerId: player.id,
      score: rounds.reduce((sum, round) => sum + round.points, 0),
      bid: phase === "bidding" ? (seat < turnSeat ? bid : null) : bid,
      tricksWon: phase === "round-scored" ? tricksWon : seat === 1 ? 1 : 0,
      rounds,
    };
  });
  const plays: TrickPlay[] = players
    .slice(0, playCount)
    .map((player, seat) => ({ playerId: player.id, card: CARDS[seat] }));
  const winning =
    plays.find((play) => play.card.kind === "Ace") ??
    plays.reduce<TrickPlay | undefined>(
      (best, play) =>
        play.card.kind === "Hearts" &&
        (!best || play.card.rank > best.card.rank)
          ? play
          : best,
      undefined,
    );
  return {
    gameId: "STORY",
    selfPlayerId: "p0",
    hostPlayerId: "p0",
    canStart: false,
    canCancel: false,
    phase,
    players,
    standings,
    minPlayers: 3,
    maxPlayers: 6,
    roundNumber,
    totalRounds: 60 / count,
    trumpCard: { id: "d5", kind: "Diamonds", rank: 5 },
    trumpSuit: "Diamonds",
    turnPlayerId:
      phase === "playing" || phase === "bidding"
        ? players[turnSeat % count].id
        : null,
    dealerPlayerId: players[count - 1].id,
    hand: [],
    legalCardIds: [],
    currentTrick: {
      leadSuit: plays.length ? "Hearts" : null,
      plays,
      winningCardId: winning?.card.id ?? null,
    },
    lastTrickWinnerId: null,
    unseen: { aces: 4, jokers: 4 },
    noMatchingBids: false,
    forbiddenBid: null,
  };
}

function Screen({
  state,
  bidding = false,
  bidsSoFar = [],
}: {
  state: GameState;
  bidding?: boolean;
  bidsSoFar?: { name: string; bid: number }[];
}) {
  const action = bidding ? (
    <BiddingPanel
      roundNumber={state.roundNumber}
      forbiddenBid={1}
      bidsSoFar={bidsSoFar}
      onSubmitBid={() => {}}
    />
  ) : undefined;
  return (
    <main className="game-main">
      <TrickArea state={state} action={action} />
    </main>
  );
}

export const BiddingThree = () => (
  <Screen state={tableState(3, "bidding", 0, 1)} />
);
export const YourBidThree = () => (
  <Screen state={tableState(3, "bidding", 0, 0)} bidding />
);
export const YourBidSixAfterOthers = () => (
  <Screen
    state={tableState(6, "bidding", 0, 0)}
    bidding
    bidsSoFar={[
      { name: "Ada", bid: 1 },
      { name: "Bartholomew", bid: 2 },
      { name: "Cy", bid: 0 },
      { name: "Dov", bid: 1 },
      { name: "Esperanza", bid: 3 },
    ]}
  />
);
export const PlayingThree = () => (
  <Screen state={tableState(3, "playing", 1, 1)} />
);
export const TrickCompleteThree = () => (
  <Screen state={tableState(3, "trick-complete", 3)} />
);
export const RoundScoredThree = () => (
  <Screen state={tableState(3, "round-scored")} />
);
export const BiddingSix = () => (
  <Screen state={tableState(6, "bidding", 0, 2)} />
);
export const PlayingSix = () => (
  <Screen state={tableState(6, "playing", 3, 3)} />
);
export const TrickCompleteSix = () => (
  <Screen state={tableState(6, "trick-complete", 6)} />
);
export const RoundScoredSix = () => (
  <Screen state={tableState(6, "round-scored")} />
);

function sequence(count: number): GameState[] {
  const steps = [tableState(count, "playing", 0, 0)];
  for (let played = 1; played < count; played++)
    steps.push(tableState(count, "playing", played, played));
  steps.push(tableState(count, "trick-complete", count));
  steps.push(tableState(count, "round-scored"));
  return steps;
}

function Live({ count }: { count: number }) {
  const [step, setStep] = useState(0);
  const steps = sequence(count);
  const state = steps[step % steps.length];
  useEffect(() => {
    const delay =
      state.phase === "trick-complete" || state.phase === "round-scored"
        ? 2500
        : 900;
    const timer = window.setTimeout(
      () => setStep((current) => current + 1),
      delay,
    );
    return () => window.clearTimeout(timer);
  }, [step, state.phase]);
  return <Screen state={state} />;
}

export const LiveTrickFour = () => <Live count={4} />;
export const LiveTrickSix = () => <Live count={6} />;
