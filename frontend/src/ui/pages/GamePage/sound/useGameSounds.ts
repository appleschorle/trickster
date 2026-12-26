import { useEffect, useRef } from "react";
import { needsMyAction } from "../../../../game/turn";
import type { GameState } from "../../../../game/types";
import { sounds, startMusic, stopMusic } from "./engine";
import { useSoundSettings } from "./settings";
import { buzzForTurn } from "./haptics";
import { useTheme } from "../../../components/TopBar/theme";

function leaderChanged(before: GameState, state: GameState): boolean {
  const { winningCardId, plays } = state.currentTrick;
  return (
    state.phase === "playing" &&
    plays.length > 1 &&
    plays.length > before.currentTrick.plays.length &&
    winningCardId !== null &&
    winningCardId !== before.currentTrick.winningCardId
  );
}

function trickWinnerIsMe(state: GameState): boolean {
  const { plays, winningCardId } = state.currentTrick;
  return (
    plays.find((play) => play.card.id === winningCardId)?.playerId ===
    state.selfPlayerId
  );
}

function iWon(state: GameState): boolean {
  const scores = Object.values(state.standings).map(
    (standing) => standing.score,
  );
  return state.standings[state.selfPlayerId]?.score === Math.max(...scores);
}

export function useGameSounds(state: GameState) {
  const previous = useRef<GameState | null>(null);

  useEffect(() => {
    const before = previous.current;
    previous.current = state;
    if (!before || before.gameId !== state.gameId) return;

    if (state.phase !== before.phase) {
      if (state.phase === "trick-complete")
        sounds.trickWon(trickWinnerIsMe(state));
      if (state.phase === "round-scored") sounds.roundOver();
      if (state.phase === "finished") sounds.gameOver(iWon(state));
    }
    if (state.currentTrick.plays.length > before.currentTrick.plays.length)
      sounds.cardPlayed();
    if (leaderChanged(before, state)) sounds.leadTaken(trickWinnerIsMe(state));
    if (needsMyAction(state) && !needsMyAction(before)) {
      sounds.yourTurn();
      buzzForTurn();
    }
  }, [state]);
}

export function useBackgroundMusic(state: GameState | null) {
  const { music } = useSoundSettings();
  const christmas = useTheme() === "christmas";
  const playing = music && state?.phase !== "finished";
  const playlist = !state || state.phase === "lobby" ? "lobby" : "game";

  useEffect(() => {
    if (!playing) return;
    startMusic(playlist, christmas);
    return stopMusic;
  }, [playing, playlist, christmas]);
}
