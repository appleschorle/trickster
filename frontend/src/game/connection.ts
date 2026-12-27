import { useSyncExternalStore } from "react";
import type { GameState, Suit } from "./types";
import { emitReaction, type ReactionEvent, type ReactionId } from "./reactions";
import { hasKey, t } from "../i18n";

type Command =
  | {
      type: "createTable";
      playerName: string;
      seats: number;
      noMatchingBids: boolean;
      practice?: boolean;
    }
  | { type: "joinTable"; gameId: string; playerName: string }
  | { type: "leaveTable" }
  | { type: "cancelGame" }
  | { type: "setReady"; ready: boolean }
  | { type: "startGame" }
  | { type: "addBot" }
  | { type: "removeBot"; playerId: string }
  | { type: "removePlayer"; playerId: string }
  | { type: "moveSeat"; playerId: string; toIndex: number }
  | { type: "shuffleSeats" }
  | { type: "placeBid"; bid: number }
  | { type: "playCard"; cardId: string }
  | { type: "chooseTrump"; suit: Suit }
  | { type: "sendReaction"; reaction: ReactionId };

type ServerMessage =
  | { type: "state"; state: GameState }
  | ({ type: "reaction" } & ReactionEvent)
  | { type: "unseated"; reason?: UnseatedReason }
  | { type: "error"; code?: string; message: string };

export type UnseatedReason = "cancelled" | "removed";

export type ConnectionStatus =
  "connecting" | "connected" | "reconnecting" | "replaced";

interface GameSnapshot {
  status: ConnectionStatus;
  state: GameState | null;
  error: string | null;
  notice: UnseatedReason | null;
}

export type TableMode = "create" | "join";

const SESSION_URL = "/api/session";
const SOCKET_URL = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/ws`;
const CLOSE_REPLACED = 4000;
const MIN_RETRY_MS = 500;
const MAX_RETRY_MS = 10_000;

let socket: WebSocket | null = null;
let opening = false;
let retryDelay = MIN_RETRY_MS;
let retryTimer: number | undefined;
let pending: { resolve: () => void; reject: (error: Error) => void } | null =
  null;
let snapshot: GameSnapshot = {
  status: "connecting",
  state: null,
  error: null,
  notice: null,
};
const listeners = new Set<() => void>();

function update(patch: Partial<GameSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener();
}

function send(command: Command): void {
  if (socket?.readyState === WebSocket.OPEN)
    socket.send(JSON.stringify(command));
}

function parse(raw: string): ServerMessage | null {
  try {
    return JSON.parse(raw) as ServerMessage;
  } catch {
    return null;
  }
}

function settlePending(error?: string): void {
  if (!pending) return;
  if (error) pending.reject(new Error(error));
  else pending.resolve();
  pending = null;
}

function handleMessage(message: ServerMessage): void {
  switch (message.type) {
    case "state":
      update({ status: "connected", state: message.state, error: null });
      settlePending();
      break;
    case "unseated":
      update({
        status: "connected",
        state: null,
        error: null,
        notice: message.reason ?? null,
      });
      break;
    case "reaction":
      emitReaction({
        seq: message.seq,
        playerId: message.playerId,
        reaction: message.reaction,
      });
      break;
    case "error": {
      const key = `error.${message.code}`;
      const text = hasKey(key) ? t(key) : message.message;
      if (pending) settlePending(text);
      else update({ error: text });
      break;
    }
  }
}

function scheduleReconnect(): void {
  update({ status: snapshot.state ? "reconnecting" : "connecting" });
  window.clearTimeout(retryTimer);
  retryTimer = window.setTimeout(connect, retryDelay);
  retryDelay = Math.min(retryDelay * 2, MAX_RETRY_MS);
}

export async function connect(): Promise<void> {
  window.clearTimeout(retryTimer);
  if (socket || opening) return;
  opening = true;

  try {
    const response = await fetch(SESSION_URL, { method: "POST" });
    if (!response.ok)
      throw new Error(`session request failed: ${response.status}`);
  } catch {
    opening = false;
    scheduleReconnect();
    return;
  }

  const ws = new WebSocket(SOCKET_URL);
  socket = ws;
  opening = false;

  ws.addEventListener("open", () => {
    retryDelay = MIN_RETRY_MS;
  });

  ws.addEventListener("message", (event) => {
    const message = parse(String(event.data));
    if (message) handleMessage(message);
  });

  ws.addEventListener("close", (event) => {
    if (socket !== ws) return;
    socket = null;
    settlePending(t("error.connection"));
    if (event.code === CLOSE_REPLACED) update({ status: "replaced" });
    else scheduleReconnect();
  });
}

export type TableRequest =
  | {
      mode: "create";
      playerName: string;
      seats: number;
      noMatchingBids: boolean;
      practice?: boolean;
    }
  | { mode: "join"; playerName: string; tableCode: string };

export function enterTable(request: TableRequest): Promise<void> {
  if (socket?.readyState !== WebSocket.OPEN) {
    return Promise.reject(new Error(t("error.notConnected")));
  }
  settlePending(t("error.superseded"));
  update({ notice: null });
  return new Promise((resolve, reject) => {
    pending = { resolve, reject };
    send(
      request.mode === "create"
        ? {
            type: "createTable",
            playerName: request.playerName,
            seats: request.seats,
            noMatchingBids: request.noMatchingBids,
            practice: request.practice,
          }
        : {
            type: "joinTable",
            gameId: request.tableCode,
            playerName: request.playerName,
          },
    );
  });
}

export function inviteLink(tableCode: string): string {
  return `${location.origin}/?table=${encodeURIComponent(tableCode)}`;
}

export const leaveTable = () => send({ type: "leaveTable" });
export const cancelGame = () => send({ type: "cancelGame" });
export const setReady = (ready: boolean) => send({ type: "setReady", ready });
export const startGame = () => send({ type: "startGame" });
export const addBot = () => send({ type: "addBot" });
export const removeBot = (playerId: string) =>
  send({ type: "removeBot", playerId });
export const removePlayer = (playerId: string) =>
  send({ type: "removePlayer", playerId });
export const moveSeat = (playerId: string, toIndex: number) =>
  send({ type: "moveSeat", playerId, toIndex });
export const shuffleSeats = () => send({ type: "shuffleSeats" });
export const placeBid = (bid: number) => send({ type: "placeBid", bid });
export const playCard = (cardId: string) => send({ type: "playCard", cardId });
export const chooseTrump = (suit: Suit) => send({ type: "chooseTrump", suit });
export const sendReaction = (reaction: ReactionId) =>
  send({ type: "sendReaction", reaction });

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useGame(): GameSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot);
}
