# Trickster

Frontend for a Wizard-style trick-taking card game. Vite + React + TypeScript.

The backend is the single source of truth. The frontend sends player commands
(`join`, `placeBid`, `playCard`, `chooseTrump`) over a WebSocket and renders
whatever game state the backend sends back. It holds no game rules: legal
cards, turn order, trump, and scoring are all decided server-side.

## Layout

```
src/
  game/
    types.ts        Wire types for the game state the backend sends.
    connection.ts   WebSocket connection, command senders, and the useGame() hook.
  ui/               React pages and components that render the current state.
```

The frontend always connects to `/ws` on its own host. In dev, Vite proxies `/ws` to the
backend on `localhost:8080`. Wherever the built app is hosted, that host must likewise
forward `/ws` (as a WebSocket upgrade) to the backend. Because the browser only ever talks
to one origin, there is no cross-origin setup to manage.

## Commands

```
npm run dev       # start the dev server (needs the backend running)
npm run build     # typecheck + production build
npm run lint
```
