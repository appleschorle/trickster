# Trickster Backend

Authoritative game server for the Wizard-style trick-taking game in
`../frontend`. Go, hexagonal/ports-and-adapters architecture, one
external dependency (`gorilla/websocket`).

## Architecture

```
internal/
  domain/        Pure game rules - cards, dealing, trump, trick resolution,
                  scoring. No I/O, no framework imports. A direct port of
                  the frontend's src/domain layer.

  application/    Use-case layer.
                    Game   - the state machine for one table: enforces turn
                             order and phase transitions, mirrors the
                             frontend's MockGameServerAdapter but driven by
                             real players instead of bots.
                    Hub    - resolves a gameId to its Game; tables are
                             created explicitly and cleaned up when empty or
                             abandoned.
                    Publisher - the outbound port Game uses to push each
                             player's View out, implemented by an adapter.

  adapters/ws/    Inbound adapter: session cookies, the websocket handler
                  (createTable/joinTable/leaveTable/setReady/startGame/
                  placeBid/playCard/chooseTrump in; state/unseated/error out), and
                  Publisher, routing each View to the connection that
                  currently holds that player's seat.

cmd/server/       Composition root: wires the adapter into an HTTP server.
```

Dependency direction only ever points inward: `adapters -> application ->
domain`. Swapping the websocket adapter for something else (e.g. a test
harness) requires no changes to `application` or `domain`.

Every real player drives their own turn over the websocket; there is no bot
logic here.

## Running

```
CGO_ENABLED=0 go run ./cmd/server   # listens on 127.0.0.1:8080 (override with ADDR)
```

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
- In the lobby, a disconnected player's seat is released after 30s (the host
  role passes on). The host can only start when everyone is connected.
- Mid-game, a disconnected player keeps their seat indefinitely (the game
  waits for them). `leaveTable` mid-game gives up the seat but leaves it in
  the game, marked disconnected.
- A table with nobody connected for 10 minutes is deleted.

## Deployment and abuse limits

The server listens on loopback only and serves both `/api` and the embedded
frontend (`internal/adapters/web`, built by `../build.sh`). In production
`cloudflared` forwards traffic to it (see `../DEPLOYMENT.md`). It trusts these
headers, but only on connections from loopback:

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
| Player names | 24 chars, no control characters |
| Message size | 4 KB |

Game commands are validated server-side: bids must be 0..round number,
trump must be a real suit, and cards must be in hand and legal.

A player creates a table (becoming its host) and gets a random code such as
`K7QX-92HM` (8 characters, no look-alikes like 0/O or 1/I/L; case, spaces
and the dash are ignored when joining). Others join with that code.
The host starts the game once at least 3 players (Wizard's minimum table
size) are seated; joins to a started game are rejected.

## Commands

```
go build ./...    # compile
go vet ./...      # static checks
gofmt -l .         # formatting check
```
