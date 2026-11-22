package application

import (
	"errors"
	"sync"

	"trickster-backend/internal/domain"
)

var errNoSuchTable = errors.New("no table with that name")

// Hub is the inbound port the adapters call into: it resolves a gameId to
// its Game and forwards each action. Tables are created explicitly by
// their host and removed once everyone has left the lobby.
type Hub struct {
	mu        sync.Mutex
	games     map[string]*Game
	publisher Publisher
}

func NewHub(publisher Publisher) *Hub {
	return &Hub{games: map[string]*Game{}, publisher: publisher}
}

func (h *Hub) Create(gameID, playerID, playerName string) error {
	h.mu.Lock()
	defer h.mu.Unlock()

	if _, exists := h.games[gameID]; exists {
		return errors.New("a table with that name already exists")
	}
	game := NewGame(gameID, playerID, h.publisher)
	if err := game.Join(playerID, playerName); err != nil {
		return err
	}
	h.games[gameID] = game
	return nil
}

func (h *Hub) Join(gameID, playerID, playerName string) error {
	game, ok := h.game(gameID)
	if !ok {
		return errNoSuchTable
	}
	return game.Join(playerID, playerName)
}

func (h *Hub) Leave(gameID, playerID string) {
	h.mu.Lock()
	defer h.mu.Unlock()

	game, ok := h.games[gameID]
	if !ok {
		return
	}
	if game.Leave(playerID) {
		delete(h.games, gameID)
	}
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
