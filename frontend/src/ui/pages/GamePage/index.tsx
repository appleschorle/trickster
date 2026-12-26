import { BiddingPanel } from "./BiddingPanel";
import { GameOver } from "./GameOver";
import { Hand } from "./Hand";
import { DealAnimation } from "./DealAnimation";
import { Scoreboard } from "./Scoreboard";
import { TrickArea } from "./TrickArea";
import { TrumpChooser } from "./TrumpChooser";
import { WaitingRoom } from "./WaitingRoom";
import { YourRound } from "./YourRound";
import { ReactionLayer, ReactionTray } from "./Reactions";
import { RoundCounter } from "./RoundCounter";
import { PhoneGame } from "./PhoneGame";
import { usePhoneLayout } from "./usePhoneLayout";
import { Brand, TopBar } from "../../components/TopBar";
import {
  cancelGame,
  chooseTrump,
  placeBid,
  playCard,
  useGame,
  type ConnectionStatus,
} from "../../../game/connection";
import type { ReactNode } from "react";
import { SoundToggle } from "./sound/SoundToggle";
import { useGameSounds } from "./sound/useGameSounds";
import type { GameState } from "../../../game/types";
import { openTutorial } from "../../tutorial/openState";

function tableAction(state: GameState): ReactNode {
  const isDealer = state.dealerPlayerId === state.selfPlayerId;
  const isMyTurn = state.turnPlayerId === state.selfPlayerId;
  if (state.phase === "choosing-trump" && isDealer)
    return <TrumpChooser onChooseTrump={chooseTrump} />;
  if (state.phase === "bidding" && isMyTurn)
    return (
      <BiddingPanel
        key={state.roundNumber}
        roundNumber={state.roundNumber}
        forbiddenBid={state.forbiddenBid}
        bidsSoFar={state.players.flatMap((player) => {
          const bid = state.standings[player.id]?.bid;
          return bid === null || bid === undefined
            ? []
            : [{ name: player.name, bid }];
        })}
        onSubmitBid={placeBid}
      />
    );
  return null;
}

export function GamePage({
  state,
  onShowRules,
}: {
  state: GameState;
  onShowRules: () => void;
}) {
  const { status, error } = useGame();
  useGameSounds(state);
  return (
    <GameView
      state={state}
      status={status}
      error={error}
      onShowRules={onShowRules}
    />
  );
}

interface GameViewProps {
  state: GameState;
  status: ConnectionStatus;
  error: string | null;
  onShowRules: () => void;
  phonePanel?: number;
}

export function GameView({
  state,
  status,
  error,
  onShowRules,
  phonePanel,
}: GameViewProps) {
  const offline = status !== "connected";
  const phone = usePhoneLayout();

  if (state.phase === "lobby") {
    return (
      <fieldset className="bare-fieldset" disabled={offline}>
        <WaitingRoom state={state} error={error} />
      </fieldset>
    );
  }

  const isHost = state.hostPlayerId === state.selfPlayerId;
  const finished = state.phase === "finished";
  const action = finished ? null : tableAction(state);
  const confirmCancel = () => {
    if (window.confirm("Cancel the game for everyone?")) cancelGame();
  };

  if (phone) {
    return (
      <fieldset className="bare-fieldset phone-fieldset" disabled={offline}>
        <PhoneGame
          state={state}
          error={error}
          action={action}
          onShowRules={onShowRules}
          onCancel={!finished && state.canCancel ? confirmCancel : null}
          cancelLabel={isHost ? "Cancel game" : "Cancel game (host offline)"}
          initialPanel={phonePanel}
        />
      </fieldset>
    );
  }

  return (
    <fieldset className="bare-fieldset" disabled={offline}>
      <div className="screen">
        <TopBar
          start={<Brand />}
          center={<RoundCounter state={state} />}
          end={
            <>
              {!finished && state.canCancel && (
                <button
                  type="button"
                  className="danger-button"
                  onClick={confirmCancel}
                >
                  <span>
                    Cancel
                    <span className="wide-only">
                      {isHost ? " game" : " (host offline)"}
                    </span>
                  </span>
                </button>
              )}
              {!finished && <ReactionTray />}
              <SoundToggle />
              <button
                type="button"
                className="ghost-button"
                onClick={onShowRules}
              >
                Rules
              </button>
              <button
                type="button"
                className="ghost-button tutorial-button"
                onClick={openTutorial}
              >
                Tutorial
              </button>
            </>
          }
        />

        <div className="game-body">
          <main className="game-main">
            {error && <p className="error-text">{error}</p>}
            {finished ? (
              <GameOver state={state} />
            ) : (
              <TrickArea state={state} action={action} />
            )}
            {!finished && (
              <Hand
                key={state.roundNumber}
                state={state}
                onPlayCard={playCard}
              />
            )}
            {!finished && <DealAnimation state={state} />}
          </main>

          {!finished && (
            <aside className="game-aside">
              <Scoreboard state={state} />
              <YourRound state={state} />
            </aside>
          )}
        </div>
        <ReactionLayer state={state} />
      </div>
    </fieldset>
  );
}
