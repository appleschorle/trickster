import { useEffect, useRef, useState } from "react";
import {
  addBot,
  inviteLink,
  leaveTable,
  moveSeat,
  removeBot,
  setReady,
  shuffleSeats,
  startGame,
} from "../../../game/connection";
import type { GameState, Player } from "../../../game/types";
import { CopyButton } from "./CopyButton";
import { ArmchairIcon, BackIcon } from "../../components/Icons";
import { Brand, TopBar } from "../../components/TopBar";
import "./waitingRoom.css";

function ClockIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function ShuffleIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
    </svg>
  );
}

function ChevronIcon({ direction }: { direction: "up" | "down" }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={direction === "up" ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
    </svg>
  );
}

type Direction = "up" | "down";

function useSeatFocus(players: Player[]) {
  const listRef = useRef<HTMLUListElement>(null);
  const pending = useRef<{ playerId: string; direction: Direction } | null>(
    null,
  );

  useEffect(() => {
    const target = pending.current;
    const list = listRef.current;
    if (!target || !list) return;
    pending.current = null;
    const buttons = Array.from(
      list.querySelectorAll<HTMLButtonElement>("button[data-seat-player]"),
    ).filter((button) => button.dataset.seatPlayer === target.playerId);
    const preferred = buttons.find(
      (button) => button.dataset.seatDirection === target.direction,
    );
    const focusable =
      preferred && !preferred.disabled
        ? preferred
        : buttons.find((button) => !button.disabled);
    focusable?.focus();
  }, [players]);

  return {
    listRef,
    rememberFocus: (playerId: string, direction: Direction) => {
      pending.current = { playerId, direction };
    },
  };
}

const DECK_SIZE = 60;

function status(player: Player): { label: string; tone: "ok" | "idle" } {
  if (!player.connected && !player.bot)
    return { label: "Offline", tone: "idle" };
  return player.ready
    ? { label: "Ready", tone: "ok" }
    : { label: "Not ready", tone: "idle" };
}

function listNames(players: Player[]): string {
  const names = players.map((player) => player.name);
  return names.length <= 1
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function WaitingRoom({
  state,
  error,
}: {
  state: GameState;
  error: string | null;
}) {
  const isHost = state.hostPlayerId === state.selfPlayerId;
  const hostName =
    state.players.find((player) => player.id === state.hostPlayerId)?.name ??
    "the host";
  const count = state.players.length;
  const full = count >= state.maxPlayers;
  const enough = count >= state.minPlayers;
  const offline = state.players.filter(
    (player) => !player.connected && !player.bot,
  );
  const notReady = state.players.filter((player) => !player.ready);
  const readyCount = count - notReady.length;
  const self = state.players.find((player) => player.id === state.selfPlayerId);
  const selfReady = self?.ready ?? false;
  const { listRef, rememberFocus } = useSeatFocus(state.players);
  const [announcement, setAnnouncement] = useState("");

  const move = (player: Player, index: number, direction: Direction) => {
    const toIndex = direction === "up" ? index - 1 : index + 1;
    rememberFocus(player.id, direction);
    setAnnouncement(`${player.name} moved to seat ${toIndex + 1} of ${count}`);
    moveSeat(player.id, toIndex);
  };

  const shuffle = () => {
    setAnnouncement("Seats shuffled");
    shuffleSeats();
  };

  const waitingText = !enough
    ? `At least ${state.minPlayers} players are needed${isHost ? " — invite friends or add bots" : ""}.`
    : offline.length > 0
      ? `Waiting for ${listNames(offline)} to reconnect…`
      : notReady.length > 0
        ? `Waiting for ${listNames(notReady)} to get ready…`
        : isHost
          ? "Everyone is ready. Start when you like."
          : `Everyone is ready. Waiting for ${hostName} to start the game…`;

  return (
    <div className="screen lounge">
      <TopBar
        start={
          <button type="button" className="ghost-button" onClick={leaveTable}>
            <BackIcon />
            Leave
          </button>
        }
        center={<Brand />}
        end={<span className="muted">Lobby</span>}
      />

      <div className="lobby-body">
        <section className="surface lobby-players guest-list">
          <div className="section-head">
            <h1 className="section-title">Players</h1>
            <span className="muted">
              {count} of {state.maxPlayers} joined · {readyCount} ready
              {state.noMatchingBids && " · Bids can't match tricks"}
            </span>
          </div>
          {isHost && (
            <div className="seat-toolbar">
              <span className="muted small">
                Seat 1 deals first; play passes down the list.
              </span>
              <button
                type="button"
                className="ghost-button small"
                onClick={shuffle}
                disabled={count < 2}
              >
                <ShuffleIcon />
                Shuffle seats
              </button>
            </div>
          )}
          {error && <p className="error-text">{error}</p>}
          <p className="visually-hidden" aria-live="polite">
            {announcement}
          </p>
          <ul className="player-list" ref={listRef}>
            {state.players.map((player, index) => {
              const chip = status(player);
              const isSelf = player.id === state.selfPlayerId;
              const role =
                player.id === state.hostPlayerId
                  ? "Host"
                  : player.bot
                    ? "Bot"
                    : "Player";
              return (
                <li key={player.id} className="player-row">
                  {isHost && (
                    <span className="seat-mover">
                      <button
                        type="button"
                        className="seat-move-button"
                        aria-label={`Move ${player.name} up`}
                        data-seat-player={player.id}
                        data-seat-direction="up"
                        disabled={index === 0}
                        onClick={() => move(player, index, "up")}
                      >
                        <ChevronIcon direction="up" />
                      </button>
                      <button
                        type="button"
                        className="seat-move-button"
                        aria-label={`Move ${player.name} down`}
                        data-seat-player={player.id}
                        data-seat-direction="down"
                        disabled={index === count - 1}
                        onClick={() => move(player, index, "down")}
                      >
                        <ChevronIcon direction="down" />
                      </button>
                    </span>
                  )}
                  <span className="seat-number">
                    <span className="visually-hidden">Seat </span>
                    {index + 1}
                  </span>
                  <span
                    className={`avatar seat-chair${player.bot ? " is-bot" : ""}`}
                    aria-hidden="true"
                  >
                    <ArmchairIcon />
                  </span>
                  <span className="player-meta">
                    <span className="player-name">
                      {player.name}
                      {isSelf && " (you)"}
                    </span>
                    <span className="muted small">{role}</span>
                  </span>
                  {isHost && player.bot && (
                    <button
                      type="button"
                      className="ghost-button small"
                      onClick={() => removeBot(player.id)}
                    >
                      Remove
                    </button>
                  )}
                  <span className={`status-chip is-${chip.tone}`}>
                    <span className="status-dot" />
                    <span className="status-chip-label">{chip.label}</span>
                  </span>
                </li>
              );
            })}
            {Array.from(
              { length: Math.max(0, state.maxPlayers - count) },
              (_, i) => (
                <li key={`free-${i}`} className="player-row is-free">
                  {isHost && (
                    <span
                      className="seat-mover seat-mover-spacer"
                      aria-hidden="true"
                    />
                  )}
                  <span className="seat-number">
                    <span className="visually-hidden">Seat </span>
                    {count + i + 1}
                  </span>
                  <span
                    className="avatar seat-chair is-empty"
                    aria-hidden="true"
                  >
                    <ArmchairIcon />
                  </span>
                  <span className="player-meta">
                    <span className="player-name">Free seat</span>
                    <span className="muted small">Waiting for a player</span>
                  </span>
                </li>
              ),
            )}
          </ul>
          <p className="lobby-wait muted">
            <ClockIcon />
            {waitingText}
          </p>
        </section>

        <aside className="lobby-aside">
          <div className="surface aside-card key-card">
            <div className="key-tag">
              <span className="eyebrow">Game code</span>
              <span className="game-code">{state.gameId}</span>
            </div>
            <div className="button-pair">
              <CopyButton text={state.gameId} label="Copy code" />
              <CopyButton
                text={inviteLink(state.gameId)}
                label="Copy invite link"
              />
            </div>
          </div>

          <div className="surface aside-card table-card">
            <h2 className="card-title">Game settings</h2>
            <div className="kv">
              <span className="muted">Players</span>
              <span className="strong">{count}</span>
            </div>
            <div className="kv">
              <span className="muted">Rounds</span>
              <span className="strong">{enough ? state.totalRounds : "—"}</span>
            </div>
            <div className="kv">
              <span className="muted">Deck</span>
              <span className="strong">{DECK_SIZE} cards</span>
            </div>
          </div>

          {isHost ? (
            <>
              <button
                type="button"
                className="outline-button"
                onClick={addBot}
                disabled={full}
              >
                {full ? "Table is full" : "Add bot"}
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={startGame}
                disabled={!state.canStart}
              >
                Start game
              </button>
            </>
          ) : (
            <button
              type="button"
              className={selfReady ? "ready-button is-ready" : "outline-button"}
              aria-pressed={selfReady}
              onClick={() => setReady(!selfReady)}
            >
              {selfReady ? "Ready — tap to undo" : "I'm ready"}
            </button>
          )}
          <span className="muted small center">
            Only the host can start once everyone is ready.
          </span>
        </aside>
      </div>
    </div>
  );
}
