import { useEffect, useState } from "react";
import { isSuit, type GameState, type Suit } from "../../../game/types";
import { baseState, DECK, makePlayers } from "../../../testing/fixtures";
import { GameView } from ".";

const STANDARD = DECK.filter((card) => isSuit(card.kind));

function freshRound(
  count: number,
  roundNumber: number,
  deal: number,
): GameState {
  const players = makePlayers(count, (seat) => ({ bot: seat > 0 }));
  const offset = (deal * 7) % (STANDARD.length - roundNumber - 1);
  const trumpCard = STANDARD[offset + roundNumber];
  return baseState({
    phase: "bidding",
    players,
    roundNumber,
    trumpCard,
    trumpSuit: trumpCard.kind as Suit,
    turnPlayerId: players[1].id,
    dealerPlayerId: players[count - 1].id,
    hand: STANDARD.slice(offset, offset + roundNumber),
  });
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
