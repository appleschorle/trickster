import { useSyncExternalStore } from 'react'
import type { GameState, Suit } from './types'

type Command =
  | { type: 'createTable'; playerName: string }
  | { type: 'joinTable'; gameId: string; playerName: string }
  | { type: 'leaveTable' }
  | { type: 'startGame' }
  | { type: 'placeBid'; bid: number }
  | { type: 'playCard'; cardId: string }
  | { type: 'chooseTrump'; suit: Suit }

type ServerMessage =
  | { type: 'state'; state: GameState }
  | { type: 'unseated' }
  | { type: 'error'; message: string }

/**
 * connecting:   no answer from the server yet
 * connected:    live; `state` is current
 * reconnecting: connection lost; retrying, `state` is the last one seen
 * replaced:     another tab took over this session; not retrying
 */
export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'replaced'

export interface GameSnapshot {
  status: ConnectionStatus
  state: GameState | null
  error: string | null
}

export type TableMode = 'create' | 'join'

const SESSION_URL = '/api/session'
const SOCKET_URL = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`
const CLOSE_REPLACED = 4000
const MIN_RETRY_MS = 500
const MAX_RETRY_MS = 10_000

let socket: WebSocket | null = null
let opening = false
let retryDelay = MIN_RETRY_MS
let retryTimer: number | undefined
let pending: { resolve: () => void; reject: (error: Error) => void } | null = null
let snapshot: GameSnapshot = { status: 'connecting', state: null, error: null }
const listeners = new Set<() => void>()

function update(patch: Partial<GameSnapshot>): void {
  snapshot = { ...snapshot, ...patch }
  for (const listener of listeners) listener()
}

function send(command: Command): void {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(command))
}

function parse(raw: string): ServerMessage | null {
  try {
    return JSON.parse(raw) as ServerMessage
  } catch {
    return null
  }
}

function settlePending(error?: string): void {
  if (!pending) return
  if (error) pending.reject(new Error(error))
  else pending.resolve()
  pending = null
}

function handleMessage(message: ServerMessage): void {
  switch (message.type) {
    case 'state':
      update({ status: 'connected', state: message.state, error: null })
      settlePending()
      break
    case 'unseated':
      update({ status: 'connected', state: null, error: null })
      break
    case 'error':
      if (pending) settlePending(message.message)
      else update({ error: message.message })
      break
  }
}

function scheduleReconnect(): void {
  update({ status: snapshot.state ? 'reconnecting' : 'connecting' })
  window.clearTimeout(retryTimer)
  retryTimer = window.setTimeout(connect, retryDelay)
  retryDelay = Math.min(retryDelay * 2, MAX_RETRY_MS)
}

/**
 * Opens the connection if it isn't already open. The server recognises
 * the session cookie and, if this browser holds a seat, sends that table's
 * state straight away - which is how a refresh or a dropped network lands
 * the player back at their table.
 */
export async function connect(): Promise<void> {
  window.clearTimeout(retryTimer)
  if (socket || opening) return
  opening = true

  try {
    const response = await fetch(SESSION_URL, { method: 'POST' })
    if (!response.ok) throw new Error(`session request failed: ${response.status}`)
  } catch {
    opening = false
    scheduleReconnect()
    return
  }

  const ws = new WebSocket(SOCKET_URL)
  socket = ws
  opening = false

  ws.addEventListener('open', () => {
    retryDelay = MIN_RETRY_MS
  })

  ws.addEventListener('message', (event) => {
    const message = parse(String(event.data))
    if (message) handleMessage(message)
  })

  ws.addEventListener('close', (event) => {
    if (socket !== ws) return
    socket = null
    settlePending('Lost connection to the game server')
    if (event.code === CLOSE_REPLACED) update({ status: 'replaced' })
    else scheduleReconnect()
  })
}

/**
 * Creates a table (the server picks its code) or joins one by code.
 * Resolves once the server seats us, or rejects with its reason.
 */
export function enterTable(mode: TableMode, playerName: string, tableCode = ''): Promise<void> {
  if (socket?.readyState !== WebSocket.OPEN) {
    return Promise.reject(new Error('Not connected to the game server'))
  }
  settlePending('Superseded by a newer request')
  return new Promise((resolve, reject) => {
    pending = { resolve, reject }
    send(mode === 'create' ? { type: 'createTable', playerName } : { type: 'joinTable', gameId: tableCode, playerName })
  })
}

/** The link that opens the lobby with this table's code filled in. */
export function inviteLink(tableCode: string): string {
  return `${location.origin}/?table=${encodeURIComponent(tableCode)}`
}

export const leaveTable = () => send({ type: 'leaveTable' })
export const startGame = () => send({ type: 'startGame' })
export const placeBid = (bid: number) => send({ type: 'placeBid', bid })
export const playCard = (cardId: string) => send({ type: 'playCard', cardId })
export const chooseTrump = (suit: Suit) => send({ type: 'chooseTrump', suit })

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useGame(): GameSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot)
}
