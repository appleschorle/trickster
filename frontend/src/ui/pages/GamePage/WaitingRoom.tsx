import { useEffect, useRef, useState } from "react";
import {
  addBot,
  inviteLink,
  leaveTable,
  moveSeat,
  removeBot,
  removePlayer,
  setReady,
  shuffleSeats,
  startGame,
} from "../../../game/connection";
import type { GameState, Player } from "../../../game/types";
import { listNames } from "../../../game/format";
import { CopyButton } from "./CopyButton";
import {
  ArmchairIcon,
  BackIcon,
  StrokeIcon,
  TutorialIcon,
} from "../../components/Icons";
import { Toolbar, ToolbarButton } from "../../components/Toolbar";
import { Brand, TopBar } from "../../components/TopBar";
import { openTutorial } from "../../tutorial/openState";
import { MusicToggle } from "./sound/SoundToggle";
import "./waitingRoom.css";
import { t } from "../../../i18n";

function ClockIcon() {
  return (
    <StrokeIcon size={18}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </StrokeIcon>
  );
}

function ShuffleIcon() {
  return (
    <StrokeIcon size={16}>
      <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
    </StrokeIcon>
  );
}

function ChevronIcon({ direction }: { direction: "up" | "down" }) {
  return (
    <StrokeIcon size={14} strokeWidth={2.5}>
      <path d={direction === "up" ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
    </StrokeIcon>
  );
}

type Direction = "up" | "down";

function SeatMarker({
  number,
  chair,
}: {
  number: number;
  chair?: "is-bot" | "is-empty";
}) {
  return (
    <>
      <span className="seat-number">
        <span className="visually-hidden">{t("waiting.seat")}</span>
        {number}
      </span>
      <span
        className={`avatar seat-chair${chair ? ` ${chair}` : ""}`}
        aria-hidden="true"
      >
        <ArmchairIcon />
      </span>
    </>
  );
}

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
    return { label: t("waiting.offline"), tone: "idle" };
  return player.ready
    ? { label: t("waiting.ready"), tone: "ok" }
    : { label: t("waiting.notReady"), tone: "idle" };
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
    t("waiting.theHost");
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
  const [removing, setRemoving] = useState<string | null>(null);
  const removeTrigger = useRef<HTMLButtonElement | null>(null);

  const keep = () => {
    setRemoving(null);
    removeTrigger.current?.focus();
  };

  const move = (player: Player, index: number, direction: Direction) => {
    const toIndex = direction === "up" ? index - 1 : index + 1;
    rememberFocus(player.id, direction);
    setAnnouncement(
      t("waiting.moved", { name: player.name, seat: toIndex + 1, count }),
    );
    moveSeat(player.id, toIndex);
  };

  const shuffle = () => {
    setAnnouncement(t("waiting.shuffled"));
    shuffleSeats();
  };

  const waitingText = !enough
    ? t(isHost ? "waiting.needPlayersHost" : "waiting.needPlayers", {
        min: state.minPlayers,
      })
    : offline.length > 0
      ? t("waiting.reconnect", {
          names: listNames(offline.map((player) => player.name)),
        })
      : notReady.length > 0
        ? t("waiting.getReady", {
            names: listNames(notReady.map((player) => player.name)),
          })
        : isHost
          ? t("waiting.allReadyHost")
          : t("waiting.allReady", { host: hostName });

  return (
    <div className="screen lounge">
      <TopBar
        start={
          <button type="button" className="ghost-button" onClick={leaveTable}>
            <BackIcon />
            {t("waiting.leave")}
          </button>
        }
        center={<Brand />}
        end={
          <>
            <span className="muted">{t("waiting.lobby")}</span>
            <Toolbar label={t("toolbar.game")}>
              <ToolbarButton label={t("tutorial.open")} onClick={openTutorial}>
                <TutorialIcon />
              </ToolbarButton>
            </Toolbar>
            <MusicToggle />
          </>
        }
      />

      <div className="lobby-body">
        <section className="surface lobby-players guest-list">
          <div className="section-head">
            <h1 className="section-title">{t("waiting.players")}</h1>
            <span className="muted">
              {t("waiting.joined", {
                count,
                max: state.maxPlayers,
                ready: readyCount,
              })}
              {state.noMatchingBids && t("waiting.noMatching")}
            </span>
          </div>
          {isHost && (
            <div className="seat-toolbar">
              <span className="muted small">{t("waiting.seatOrder")}</span>
              <button
                type="button"
                className="ghost-button small"
                onClick={shuffle}
                disabled={count < 2}
              >
                <ShuffleIcon />
                {t("waiting.shuffle")}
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
                  ? t("waiting.host")
                  : player.bot
                    ? t("waiting.bot")
                    : t("waiting.player");
              return (
                <li
                  key={player.id}
                  className={`player-row${removing === player.id ? " is-removing" : ""}`}
                >
                  {isHost && (
                    <span className="seat-mover">
                      {(["up", "down"] as const).map((direction) => (
                        <button
                          key={direction}
                          type="button"
                          className="seat-move-button"
                          aria-label={t(
                            direction === "up"
                              ? "waiting.moveUp"
                              : "waiting.moveDown",
                            { name: player.name },
                          )}
                          data-seat-player={player.id}
                          data-seat-direction={direction}
                          disabled={
                            direction === "up"
                              ? index === 0
                              : index === count - 1
                          }
                          onClick={() => move(player, index, direction)}
                        >
                          <ChevronIcon direction={direction} />
                        </button>
                      ))}
                    </span>
                  )}
                  <SeatMarker
                    number={index + 1}
                    chair={player.bot ? "is-bot" : undefined}
                  />
                  <span className="player-meta">
                    <span className="player-name">
                      {player.name}
                      {isSelf && t("waiting.you")}
                    </span>
                    <span className="muted small">{role}</span>
                  </span>
                  {isHost && !isSelf && (
                    <button
                      type="button"
                      className="ghost-button small"
                      aria-label={t("waiting.removePlayer", {
                        name: player.name,
                      })}
                      aria-expanded={
                        player.bot ? undefined : removing === player.id
                      }
                      onClick={(event) => {
                        if (player.bot) return removeBot(player.id);
                        removeTrigger.current = event.currentTarget;
                        setRemoving(player.id);
                      }}
                    >
                      {t("waiting.remove")}
                    </button>
                  )}
                  <span className={`status-chip is-${chip.tone}`}>
                    <span className="status-dot" />
                    <span className="status-chip-label">{chip.label}</span>
                  </span>
                  {isHost && removing === player.id && (
                    <div
                      className="remove-confirm"
                      role="group"
                      aria-labelledby="remove-question"
                    >
                      <span id="remove-question">
                        {t("waiting.removeConfirm", { name: player.name })}
                      </span>
                      <button
                        type="button"
                        className="ghost-button"
                        onClick={keep}
                        autoFocus
                      >
                        {t("waiting.removeCancel")}
                      </button>
                      <button
                        type="button"
                        className="danger-button"
                        onClick={() => removePlayer(player.id)}
                      >
                        {t("waiting.remove")}
                      </button>
                    </div>
                  )}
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
                  <SeatMarker number={count + i + 1} chair="is-empty" />
                  <span className="player-meta">
                    <span className="player-name">{t("waiting.free")}</span>
                    <span className="muted small">{t("waiting.freeHint")}</span>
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
              <span className="eyebrow">{t("waiting.code")}</span>
              <span className="game-code">{state.gameId}</span>
            </div>
            <div className="button-pair">
              <CopyButton text={state.gameId} label={t("waiting.copyCode")} />
              <CopyButton
                text={inviteLink(state.gameId)}
                label={t("waiting.copyLink")}
              />
            </div>
          </div>

          <div className="surface aside-card table-card">
            <h2 className="card-title">{t("waiting.settings")}</h2>
            <div className="kv">
              <span className="muted">{t("waiting.players")}</span>
              <span className="strong">{count}</span>
            </div>
            <div className="kv">
              <span className="muted">{t("waiting.rounds")}</span>
              <span className="strong">{enough ? state.totalRounds : "—"}</span>
            </div>
            <div className="kv">
              <span className="muted">{t("waiting.deck")}</span>
              <span className="strong">
                {t("count.cards", { count: DECK_SIZE })}
              </span>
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
                {full ? t("waiting.full") : t("waiting.addBot")}
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={startGame}
                disabled={!state.canStart}
              >
                {t("waiting.start")}
              </button>
            </>
          ) : (
            <button
              type="button"
              className={selfReady ? "ready-button is-ready" : "outline-button"}
              aria-pressed={selfReady}
              onClick={() => setReady(!selfReady)}
            >
              {selfReady ? t("waiting.undo") : t("waiting.imReady")}
            </button>
          )}
          <span className="muted small center">{t("waiting.hostStarts")}</span>
        </aside>
      </div>
    </div>
  );
}
