# Trickster Backend

Authoritative game server for the Wizard-style trick-taking game in
`../frontend`. Go, hexagonal/ports-and-adapters architecture, one
external dependency (`gorilla/websocket`).

## Architecture

```
internal/
  domain/          Pure game rules - cards, dealing, trump, bidding, trick
                   resolution, scoring, seating. No I/O.

  bot/             The computer players. A Strategy picks a trump suit, bid or
                   card from a View of what that seat may see. Bot simulates
                   the rest of the round over plausible hands; Basic uses
                   simple heuristics.

  application/     Use-case layer.
                     Game      - the state machine for one table: enforces
                                 turn order and phase transitions, and plays
                                 the bots' turns.
                     Hub       - resolves a gameId to its Game; tables are
                                 created explicitly and cleaned up when empty,
                                 cancelled or abandoned.
                     Publisher - outbound port Game uses to push each
                                 player's View and reactions out.
                     Clock     - outbound port for time, faked in tests.

  adapters/ws/     Inbound adapter: session cookies, rate limits, the
                   websocket handler (message types in server.go and
                   protocol.go), and the Publisher that routes each View to
                   the connection currently holding that player's seat.
  adapters/web/    Serves the embedded frontend and sets security headers.
  adapters/clock/  The real Clock.

cmd/server/        Composition root: wires the adapters into an HTTP server.
cmd/botarena/      Plays bot strategies against each other and compares them.
```

Dependency direction only ever points inward: `adapters -> application ->
bot -> domain`. Swapping the websocket adapter for something else (e.g. a test
harness) requires no changes to the layers below it.

## Bots

The host can add bots to free seats in the lobby. Creating a table with
`practice: true` skips the lobby: the other seats are filled with bots and the
first round is dealt at once. Bots run inside the server and are bound by the
same rules as everyone else; each turn is played after a 0.9s pause.

## Running

```
CGO_ENABLED=0 go run ./cmd/server   # listens on 127.0.0.1:8080 (override with ADDR)
```

Anonymous usage events are logged as JSON to stderr. Set `TRICKSTER_USAGE_LOG`
to a file path to write them there, or to `off` to disable them.

Endpoints:

- `POST /api/session` - sets the `trickster_session` HttpOnly cookie if the
  browser doesn't have one.
- `GET /api/ws` - the websocket; requires the session cookie.

The frontend reaches these through a same-origin `/api` proxy (Vite in dev),
so the server only accepts websocket upgrades whose `Origin` matches the
request host.

## Sessions and reconnects

A seat belongs to the browser's session, not to a connection. When a socket
drops, the player is marked disconnected (visible to everyone as
`connected: false`) but keeps their seat; reconnecting with the same session
cookie re-attaches them and re-sends state. A newer connection for the same
session (another tab) replaces the old one, which is closed with code 4000.
Sessions and games live in memory only, so a server restart drops them.

- Dead connections are detected by ping/pong: a ping every 25s, and a
  connection that has been silent for 60s is dropped.
- Each connection has a buffered outgoing queue; a client that stops reading
  is disconnected rather than blocking its table.
- In the lobby, a disconnected player's seat is released after 30s, or
  after 5 minutes if they are the host (the host role then passes on).
- Mid-game, a disconnected player keeps their seat indefinitely (the game
  waits for them). `leaveTable` mid-game gives up the seat but leaves it in
  the game, marked disconnected.
- The host can cancel a running game; so can any player while the host is
  disconnected.
- A table with no human connected for 10 minutes is deleted.

## Deployment and abuse limits

The server listens on loopback only and serves both `/api` and the embedded
frontend (`internal/adapters/web`, built by `../build.sh`). In production
`cloudflared` forwards traffic to it. It trusts these headers, but only on
connections from loopback:

- `CF-Connecting-IP` is used as the client IP for limits; without it, the
  last `X-Forwarded-For` entry (the Vite dev proxy).
- `X-Forwarded-Proto: https` marks the session cookie `Secure`.

Never expose the server port directly, or clients could forge both.

Limits (in `internal/adapters/ws/limits.go` and `internal/application`):

| What | Limit |
|---|---|
| New sessions per IP | burst 20, then 1/s |
| New tables per IP | burst 5, then 1 per 30s |
| Messages per connection | burst 30, then 10/s |
| Concurrent connections | 20 per IP, 2000 total |
| Tables | 500 total |
| Player names | 16 characters, no control characters |
| Message size | 4 KB |
| Reactions per player | burst 3, then 1 per 1.5s |

Per-IP limits count an IPv6 client by its /64 prefix.

Game commands are validated server-side: bids must be 0..round number
(and, with `noMatchingBids`, the last bid can't make the total equal the round
number), trump must be a real suit, and cards must be in hand and legal.

A player creates a table (becoming its host) and gets a random code such as
`K7QX-92HM` (8 characters, no look-alikes like 0/O or 1/I/L; case, spaces
and the dash are ignored when joining). Others join with that code.
The host starts the game once at least 3 players (bots included) are seated
and everyone is connected and ready; joins to a started game are rejected.

## Commands

```
go build ./...    # compile
go test ./...     # tests, including simulated whole games
go vet ./...      # static checks
gofmt -l .        # formatting check
go run ./cmd/botarena -a sim -b basic   # compare two bot strategies
```
