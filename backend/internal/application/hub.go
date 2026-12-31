package application

import (
	"fmt"
	"log/slog"
	"sync"
	"time"

	"trickster-backend/internal/domain"
)

var (
	errNoSuchTable = newError("noSuchTable", "no table with that code")
	errNotSeated   = newError("notSeated", "not seated at that table")
	errGameStarted = newError("gameStarted", "game has already started")
	errTableFull   = newError("tableFull", "table is full")
)

const (
	lobbyGrace     = 30 * time.Second
	hostLobbyGrace = 5 * time.Minute // must stay below abandonedAfter
	abandonedAfter = 10 * time.Minute
	maxTables      = 500
)

type Hub struct {
	mu        sync.Mutex
	games     map[string]*Game
	publisher Publisher
	seats     SeatReleaser
	clock     Clock
	usage     *slog.Logger
	configure func(*Game)
}

func NewHub(publisher Publisher, seats SeatReleaser, clock Clock) *Hub {
	return &Hub{games: map[string]*Game{}, publisher: publisher, seats: seats, clock: clock, usage: discardLogger()}
}

func (h *Hub) Create(gameID, playerID, playerName string, seats int, noMatchingBids bool) error {
	return h.create(gameID, playerID, playerName, seats, noMatchingBids, false)
}

func (h *Hub) CreatePractice(gameID, playerID, playerName string, seats int, noMatchingBids bool) error {
	return h.create(gameID, playerID, playerName, seats, noMatchingBids, true)
}

func (h *Hub) create(gameID, playerID, playerName string, seats int, noMatchingBids, practice bool) error {
	if err := validatePlayerName(playerName); err != nil {
		return err
	}
	if seats == 0 {
		seats = domain.MaxPlayers
	}
	if seats < domain.MinPlayers || seats > domain.MaxPlayers {
		return newError("badTableSize", fmt.Sprintf("a table seats %d to %d players", domain.MinPlayers, domain.MaxPlayers))
	}

	h.mu.Lock()
	defer h.mu.Unlock()

	if _, exists := h.games[gameID]; exists {
		return newError("tableCollision", "table code collision - please try again")
	}
	if len(h.games) >= maxTables {
		return newError("serverFull", "the server is full - try again later")
	}
	game := NewGame(gameID, playerID, seats, noMatchingBids, newUsageTracker(h.publisher, h.usage, gameID, h.clock), h.clock)
	if h.configure != nil {
		h.configure(game)
	}
	if practice {
		game.StartPractice(playerName)
	} else if err := game.Join(playerID, playerName); err != nil {
		return err
	}
	h.games[gameID] = game
	h.usage.Info("table_created", "table", AnonymousID(gameID), "seats", seats, "no_matching_bids", noMatchingBids, "practice", practice)
	return nil
}

func (h *Hub) Join(gameID, playerID, playerName string) error {
	if err := validatePlayerName(playerName); err != nil {
		return err
	}
	return h.withGame(gameID, func(game *Game) error { return game.Join(playerID, playerName) })
}

func (h *Hub) Leave(gameID, playerID string) {
	h.mu.Lock()
	game, ok := h.games[gameID]
	if ok && game.Leave(playerID) {
		h.closeLocked(gameID, game, "empty")
	}
	h.mu.Unlock()

	if ok {
		h.scheduleAbandonCheck(gameID, game)
	}
}

func (h *Hub) Cancel(gameID, playerID string) ([]string, error) {
	h.mu.Lock()
	defer h.mu.Unlock()

	game, ok := h.games[gameID]
	if !ok {
		return nil, errNoSuchTable
	}
	players, err := game.Cancel(playerID)
	if err != nil {
		return nil, err
	}
	h.closeLocked(gameID, game, "cancelled")
	return players, nil
}

func (h *Hub) Reconnect(gameID, playerID string) error {
	game, ok := h.game(gameID)
	if !ok {
		return errNotSeated
	}
	return game.Reconnect(playerID)
}

func (h *Hub) Disconnect(gameID, playerID string) {
	game, ok := h.game(gameID)
	if !ok {
		return
	}
	at, inLobby := game.Disconnect(playerID)
	if inLobby {
		h.expireLobbySeat(gameID, game, playerID, at, lobbyGrace)
	}
	h.scheduleAbandonCheck(gameID, game)
}

func (h *Hub) expireLobbySeat(gameID string, game *Game, playerID string, at time.Time, after time.Duration) {
	h.clock.AfterFunc(after, func() {
		h.mu.Lock()
		var removed, empty bool
		var wait time.Duration
		if h.games[gameID] == game {
			removed, empty, wait = game.RemoveIfStillDisconnected(playerID, at)
			if empty {
				h.closeLocked(gameID, game, "lobby_timeout")
			}
		}
		h.mu.Unlock()
		if removed {
			h.seats.ReleaseSeats([]string{playerID})
		}
		if wait > 0 {
			h.expireLobbySeat(gameID, game, playerID, at, wait)
		}
	})
}

func (h *Hub) scheduleAbandonCheck(gameID string, game *Game) {
	h.clock.AfterFunc(abandonedAfter, func() {
		h.mu.Lock()
		var released []string
		if h.games[gameID] == game && game.Abandoned(abandonedAfter) {
			released = game.HumanIDs()
			h.closeLocked(gameID, game, "abandoned")
		}
		h.mu.Unlock()
		if len(released) > 0 {
			h.seats.ReleaseSeats(released)
		}
	})
}

func (h *Hub) AddBot(gameID, playerID string) error {
	return h.withGame(gameID, func(game *Game) error { return game.AddBot(playerID) })
}

func (h *Hub) RemoveBot(gameID, playerID, botID string) error {
	return h.withGame(gameID, func(game *Game) error { return game.RemoveBot(playerID, botID) })
}

func (h *Hub) RemovePlayer(gameID, requesterID, playerID string) error {
	return h.withGame(gameID, func(game *Game) error { return game.RemovePlayer(requesterID, playerID) })
}

func (h *Hub) MoveSeat(gameID, requesterID, playerID string, toIndex int) error {
	return h.withGame(gameID, func(game *Game) error { return game.MoveSeat(requesterID, playerID, toIndex) })
}

func (h *Hub) ShuffleSeats(gameID, requesterID string) error {
	return h.withGame(gameID, func(game *Game) error { return game.ShuffleSeats(requesterID) })
}

func (h *Hub) SetReady(gameID, playerID string, ready bool) error {
	return h.withGame(gameID, func(game *Game) error { return game.SetReady(playerID, ready) })
}

func (h *Hub) Start(gameID, playerID string) error {
	return h.withGame(gameID, func(game *Game) error { return game.Start(playerID) })
}

func (h *Hub) ChooseTrump(gameID, playerID string, suit domain.Suit) error {
	return h.withGame(gameID, func(game *Game) error { return game.ChooseTrump(playerID, suit) })
}

func (h *Hub) PlaceBid(gameID, playerID string, bid int) error {
	return h.withGame(gameID, func(game *Game) error { return game.PlaceBid(playerID, bid) })
}

func (h *Hub) PlayCard(gameID, playerID, cardID string) error {
	return h.withGame(gameID, func(game *Game) error { return game.PlayCard(playerID, cardID) })
}

func (h *Hub) withGame(gameID string, f func(*Game) error) error {
	game, ok := h.game(gameID)
	if !ok {
		return errNoSuchTable
	}
	return f(game)
}

func (h *Hub) closeLocked(gameID string, game *Game, reason string) {
	game.Close()
	logTableClosed(game, reason)
	delete(h.games, gameID)
}

func (h *Hub) game(gameID string) (*Game, bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	game, ok := h.games[gameID]
	return game, ok
}
