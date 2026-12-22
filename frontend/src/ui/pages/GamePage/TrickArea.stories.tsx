import { useEffect, useState } from "react";
import type {
  Card,
  GamePhase,
  GameState,
  TrickPlay,
} from "../../../game/types";
import {
  ace,
  baseState,
  joker,
  makePlayers,
  makeStandings,
  result,
  suited,
} from "../../../testing/fixtures";
import { BiddingPanel } from "./BiddingPanel";
import { TrickArea } from "./TrickArea";

const CARDS: Card[] = [
  suited("Hearts", 9),
  suited("Hearts", 12),
  suited("Spades", 4),
  suited("Hearts", 3),
  ace(2),
  joker(0),
];

function tableState(
  count: number,
  phase: GamePhase,
  playCount = 0,
  turnSeat = 0,
): GameState {
  const players = makePlayers(count, (seat) => ({ bot: seat > 0 }));
  const standings = makeStandings(players, (seat) => {
    const bid = (seat * 3 + 1) % 4;
    const tricksWon = seat % 3 === 1 ? Math.max(0, bid - 1) : bid;
    return {
      rounds: phase === "round-scored" ? [result(bid, tricksWon)] : [],
      bid: phase === "bidding" ? (seat < turnSeat ? bid : null) : bid,
      tricksWon: phase === "round-scored" ? tricksWon : seat === 1 ? 1 : 0,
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
  return baseState({
    phase,
    players,
    standings,
    roundNumber: 4,
    trumpCard: suited("Diamonds", 5),
    trumpSuit: "Diamonds",
    turnPlayerId:
      phase === "playing" || phase === "bidding"
        ? players[turnSeat % count].id
        : null,
    dealerPlayerId: players[count - 1].id,
    currentTrick: {
      leadSuit: plays.length ? "Hearts" : null,
      plays,
      winningCardId: winning?.card.id ?? null,
    },
  });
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
