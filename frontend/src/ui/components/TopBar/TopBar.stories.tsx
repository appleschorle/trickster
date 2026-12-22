import type { GameState } from "../../../game/types";
import { baseState } from "../../../testing/fixtures";
import { RoundCounter } from "../../pages/GamePage/RoundCounter";
import { SoundToggle } from "../../pages/GamePage/sound/SoundToggle";
import { BackIcon } from "../Icons";
import { Brand, TopBar } from ".";

function round(
  roundNumber: number,
  totalRounds: number,
  phase: GameState["phase"] = "playing",
) {
  return baseState({ roundNumber, totalRounds, phase });
}

const back = (label: string) => (
  <button type="button" className="ghost-button">
    <BackIcon />
    {label}
  </button>
);

function GameBar({
  state,
  canCancel = false,
}: {
  state: GameState;
  canCancel?: boolean;
}) {
  return (
    <TopBar
      start={<Brand />}
      center={<RoundCounter state={state} />}
      end={
        <>
          {canCancel && (
            <button type="button" className="danger-button">
              Cancel game
            </button>
          )}
          <SoundToggle />
          <button type="button" className="ghost-button">
            Rules
          </button>
        </>
      }
    />
  );
}

export const GameFirstRound = () => <GameBar state={round(1, 15)} />;
export const GameLateRound = () => <GameBar state={round(12, 15)} />;
export const GameWithCancel = () => <GameBar state={round(4, 20)} canCancel />;
export const GameOver = () => <GameBar state={round(15, 15, "finished")} />;
export const WaitingRoom = () => (
  <TopBar
    start={back("Leave")}
    center={<Brand />}
    end={<span className="muted">Lobby</span>}
  />
);
export const Rules = () => (
  <TopBar start={back("Back to game")} center={<Brand title="RULES" />} />
);
