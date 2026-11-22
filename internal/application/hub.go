package application

import (
	"errors"
	"sync"
	"time"

	"trickster-backend/internal/domain"
)

var (
	errNoSuchTable = errors.New("no table with that code")
	errNotSeated   = errors.New("not seated at that table")
)

const (
	// lobbyGrace is how long a disconnected player keeps their lobby seat.
	lobbyGrace = 30 * time.Second
	// abandonedAfter is how long a table survives with nobody connected.
	abandonedAfter = 10 * time.Minute
	// maxTables caps memory use from table creation.
	maxTables = 500
)

// Hub is the inbound port the adapters call into: it resolves a gameId to
// its Game and forwards each action. Tables are created explicitly by
// their host and removed once everyone has left the lobby, or once nobody
// has been connected for abandonedAfter.
type Hub struct {
	mu        sync.Mutex
	games     map[string]*Game
	publisher Publisher
}

func NewHub(publisher Publisher) *Hub {
	return &Hub{games: map[string]*Game{}, publisher: publisher}
}

// Create opens a table under gameID (from NewTableCode) with the creator
// as host.
func (h *Hub) Create(gameID, playerID, playerName string) error {
	if err := validatePlayerName(playerName); err != nil {
		return err
	}

	h.mu.Lock()
	defer h.mu.Unlock()

	if _, exists := h.games[gameID]; exists {
		return errors.New("table code collision - please try again")
	}
	if len(h.games) >= maxTables {
		return errors.New("the server is full - try again later")
	}
	game := NewGame(gameID, playerID, h.publisher)
	if err := game.Join(playerID, playerName); err != nil {
		return err
	}
	h.games[gameID] = game
	return nil
}

func (h *Hub) Join(gameID, playerID, playerName string) error {
	if err := validatePlayerName(playerName); err != nil {
		return err
	}
	game, ok := h.game(gameID)
	if !ok {
		return errNoSuchTable
	}
	return game.Join(playerID, playerName)
}

// Leave gives up the player's seat for good.
func (h *Hub) Leave(gameID, playerID string) {
	h.mu.Lock()
	game, ok := h.games[gameID]
	if ok && game.Leave(playerID) {
		game.Close()
		delete(h.games, gameID)
	}
	h.mu.Unlock()

	if ok {
		h.scheduleAbandonCheck(gameID, game)
	}
}

// Reconnect re-attaches a player to the seat they still hold.
func (h *Hub) Reconnect(gameID, playerID string) error {
	game, ok := h.game(gameID)
	if !ok {
		return errNotSeated
	}
	return game.Reconnect(playerID)
}

// Disconnect records that a player's connection dropped. Their seat is
// kept so they can Reconnect; a lobby seat is released after lobbyGrace.
func (h *Hub) Disconnect(gameID, playerID string) {
	game, ok := h.game(gameID)
	if !ok {
		return
	}
	at, inLobby := game.Disconnect(playerID)
	if inLobby {
		time.AfterFunc(lobbyGrace, func() {
			h.mu.Lock()
			defer h.mu.Unlock()
			if h.games[gameID] == game && game.RemoveIfStillDisconnected(playerID, at) {
				game.Close()
				delete(h.games, gameID)
			}
		})
	}
	h.scheduleAbandonCheck(gameID, game)
}

func (h *Hub) scheduleAbandonCheck(gameID string, game *Game) {
	time.AfterFunc(abandonedAfter, func() {
		h.mu.Lock()
		defer h.mu.Unlock()
		if h.games[gameID] == game && game.Abandoned(abandonedAfter) {
			game.Close()
			delete(h.games, gameID)
		}
	})
}

func (h *Hub) Start(gameID, playerID string) error {
	game, ok := h.game(gameID)
	if !ok {
		return errNoSuchTable
	}
	return game.Start(playerID)
}

func (h *Hub) ChooseTrump(gameID, playerID string, suit domain.Suit) error {
	game, ok := h.game(gameID)
	if !ok {
		return errNoSuchTable
	}
	return game.ChooseTrump(playerID, suit)
}

func (h *Hub) PlaceBid(gameID, playerID string, bid int) error {
	game, ok := h.game(gameID)
	if !ok {
		return errNoSuchTable
	}
	return game.PlaceBid(playerID, bid)
}

func (h *Hub) PlayCard(gameID, playerID, cardID string) error {
	game, ok := h.game(gameID)
	if !ok {
		return errNoSuchTable
	}
	return game.PlayCard(playerID, cardID)
}

func (h *Hub) game(gameID string) (*Game, bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	game, ok := h.games[gameID]
	return game, ok
}
