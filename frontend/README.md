# Trickster

Frontend for a Wizard-style trick-taking card game. Vite + React + TypeScript.

The backend is the single source of truth. The frontend sends player commands
(`createTable`, `joinTable`, `leaveTable`, `setReady`, `startGame`, `placeBid`,
`playCard`, `chooseTrump`) over a WebSocket and renders whatever game state the backend
sends back. It holds no game rules: legal cards, turn order, trump, and scoring
are all decided server-side. Which page shows (lobby, waiting room, game) is
decided by that state too, so there is no client-side routing.

## Tables and invites

Creating a table gets a random code from the server (e.g. `K7QX-92HM`). The waiting
room shows it with buttons to copy the code or an invite link (`/?table=K7QX-92HM`),
which opens the lobby with the code filled in. Copying needs HTTPS or localhost;
elsewhere the code and link are shown as selectable text.

## Connection and reconnects

On load the app calls `POST /api/session` (which sets an HttpOnly session
cookie) and opens `/api/ws`. If this browser already holds a seat, the backend
immediately sends that table's state, so a refresh or a dropped network puts
the player straight back at their table. A lost connection is retried with
backoff (0.5s up to 10s) while the last state stays on screen with controls
disabled. Opening the game in a second tab takes the session over; the first
tab stops retrying and offers to take it back.

## Translations

UI text lives in `src/i18n/`: `en.ts` is the source of truth and `de.ts` / `lt.ts` are typed against it, so a missing key fails `tsc`. Use `t("key", { param })` in components; plural entries are `{ one, few, other }` objects chosen by `Intl.PluralRules` from the `count` param. Server errors arrive as `error.<code>` keys.

Tutorial steps hold keys (`tutorial.title.*`, `tutorial.text.*`, `tutorial.nudge.*`) and are rendered with `stepText(step, lang)`, which fills card and suit names from `card.ofSuit` and `suit.*`; write card names in a nominative position (after a colon or dash) so Lithuanian needs no case agreement.

To add a language: create `xx.ts` typed as `Dictionary`, register it in `LOCALE_NAMES` and `DICTIONARIES` in `src/i18n/index.ts`, and add its `latin-ext` fonts if it needs more than basic Latin. In Ladle, append `?lang=xx` to view stories in it.

## Theming and skins

All colours, textures and shadows come from custom properties defined in `src/ui/tokens.css`: light values on `:root`, dark values on `:root[data-theme="dark"]`. Component CSS only reads them (derived shades use `color-mix()`), so a new look is a matter of redefining tokens. The main groups:

- surfaces and text: `--bg`, `--surface`, `--subtle`, `--text`, `--muted`, `--border`
- accents: `--primary-bg`, `--gold`, `--brass`, `--danger`, `--ok-*`, `--turn-*`, `--focus-ring`
- table: `--wood`, `--table-texture`, `--table-edge`, `--table-border`
- cards: `--card-face`, `--card-edge`, `--clubs`..`--spades`, `--ace-face`, `--joker-face`, `--back*`, `--card-back-image`
- paper notes: `--paper*`, `--tape`, `--highlighter`; whiteboard: `--board*`, `--marker-*`
- shadows: `--shadow-ink`, `--surface-shadow`, `--card-shadow`

A skin is a `:root[data-skin="name"]` block that redefines tokens, plus an optional `:root[data-skin="name"][data-theme="dark"]` block, and adds its assets, for example `--table-texture: url("./assets/felt.webp")`. Put it after `tokens.css`: it ties with the dark block on specificity and wins by order, so every token the skin sets also needs a dark variant. Zen mode is built the same way (`src/ui/zen.css`). The `data-skin` switch itself and a Christmas skin come next.

## Layout

```
src/
  game/
    types.ts        Wire types for the game state the backend sends.
    connection.ts   WebSocket connection, command senders, and the useGame() hook.
  ui/               React pages and components that render the current state.
```

The frontend only talks to `/api/*` on its own host. In dev, Vite proxies `/api` (including
the WebSocket upgrade) to the backend on `127.0.0.1:8080`. Wherever the built app is hosted,
that host must likewise forward `/api` to the backend. Because the browser only ever talks
to one origin, there is no cross-origin setup to manage.

## Commands

```
npm run dev       # start the dev server (needs the backend running)
npm run build     # typecheck + production build
npm run lint
npm run ladle     # browse components on their own with made-up state (*.stories.tsx)
```

Stories render components with fixed, made-up game states and need no backend.
Write the stories' plain components without Ladle's `Story` type: importing it
pulls Ladle's own source typings into `tsc -b`, and they fail to type-check.
Ladle runs on its own Vite 6 and uses `.ladle/vite.config.mjs`, not the app's
`vite.config.ts`: loading the app's Vite 8 React plugin leaves Ladle's dev
server answering 404 for every script and showing a blank page.
