# Trickster Backend

Authoritative game server for the Wizard-style trick-taking game in
`trickster-frontend`. Go, hexagonal/ports-and-adapters architecture, one
external dependency (`gorilla/websocket`).

## Architecture

```
internal/
  domain/        Pure game rules - cards, dealing, trump, trick resolution,
                  scoring. No I/O, no framework imports. A direct port of
                  trickster-frontend's src/domain layer.

  application/    Use-case layer.
                    Game   - the state machine for one table: enforces turn
                             order and phase transitions, mirrors the
                             frontend's MockGameServerAdapter but driven by
                             real players instead of bots.
                    Hub    - resolves a gameId to its Game, creating one on
                             first join.
                    Publisher - the outbound port Game uses to push each
                             player's View out, implemented by an adapter.

  adapters/ws/    Inbound adapter: a websocket handler that speaks the exact
                  wire protocol trickster-frontend/src/adapters/websocket/
                  protocol.ts already expects (join/placeBid/playCard/
                  chooseTrump in, state/error out), and implements
                  Publisher by routing each View to the right connection.

cmd/server/       Composition root: wires the adapter into an HTTP server.
```

Dependency direction only ever points inward: `adapters -> application ->
domain`. Swapping the websocket adapter for something else (e.g. a test
harness) requires no changes to `application` or `domain`.

Every real player drives their own turn over the websocket; there is no bot
logic here.

## Running

```
go run ./cmd/server          # listens on :8080 (override with PORT)
```

The frontend reaches it through a same-origin `/ws` proxy (Vite in dev,
nginx in Docker), so the server only accepts websocket upgrades whose
`Origin` matches the request host.

A player creates a table (becoming its host) and others join it by name.
The host starts the game once at least 3 players (Wizard's minimum table
size) are seated; joins to a started game are rejected.

## Commands

```
go build ./...    # compile
go vet ./...      # static checks
gofmt -l .         # formatting check
```
