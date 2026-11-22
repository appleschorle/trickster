import { useSyncExternalStore } from 'react'
import type { GameState, Suit } from './types'

type Command =
  | { type: 'createTable'; gameId: string; playerName: string }
  | { type: 'joinTable'; gameId: string; playerName: string }
  | { type: 'startGame' }
  | { type: 'placeBid'; bid: number }
  | { type: 'playCard'; cardId: string }
  | { type: 'chooseTrump'; suit: Suit }

type ServerMessage = { type: 'state'; state: GameState } | { type: 'error'; message: string }

export interface GameSnapshot {
  state: GameState | null
  error: string | null
}

const BACKEND_URL = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`

let socket: WebSocket | null = null
let snapshot: GameSnapshot = { state: null, error: null }
const listeners = new Set<() => void>()

function setSnapshot(next: GameSnapshot): void {
  snapshot = next
  for (const listener of listeners) listener()
}

function send(command: Command): void {
  socket?.send(JSON.stringify(command))
}

function parse(raw: string): ServerMessage | null {
  try {
    return JSON.parse(raw) as ServerMessage
  } catch {
    return null
  }
}

export type TableMode = 'create' | 'join'

/**
 * Opens a connection and asks the backend to create or join a table.
 * Resolves once the backend sends the first state (we're seated), and
 * rejects with the backend's message if it refuses.
 */
export function enterTable(mode: TableMode, gameId: string, playerName: string): Promise<void> {
  leave()

  return new Promise((resolve, reject) => {
    const ws = new WebSocket(BACKEND_URL)
    socket = ws
    let seated = false

    const fail = (message: string) => {
      socket = null
      ws.close()
      reject(new Error(message))
    }

    ws.addEventListener('open', () => {
      send({ type: mode === 'create' ? 'createTable' : 'joinTable', gameId, playerName })
    })

    ws.addEventListener('message', (event) => {
      const message = parse(String(event.data))
      if (message?.type === 'state') {
        seated = true
        setSnapshot({ state: message.state, error: null })
        resolve()
      } else if (message?.type === 'error') {
        if (seated) setSnapshot({ ...snapshot, error: message.message })
        else fail(message.message)
      }
    })

    ws.addEventListener('error', () => {
      if (socket !== ws) return
      if (seated) setSnapshot({ ...snapshot, error: 'Connection to the game server failed' })
      else fail('Could not reach the game server')
    })

    ws.addEventListener('close', () => {
      if (socket !== ws) return
      setSnapshot({ ...snapshot, error: 'Disconnected from the game server' })
    })
  })
}

export function leave(): void {
  const ws = socket
  socket = null
  ws?.close()
  setSnapshot({ state: null, error: null })
}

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
