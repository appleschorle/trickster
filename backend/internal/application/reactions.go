package application

import (
	"errors"
	"time"

	"trickster-backend/internal/domain"
)

const (
	reactionInterval = 1500 * time.Millisecond
	reactionBurst    = 3
)

var (
	ErrReactionTooSoon = errors.New("slow down with the reactions")
	errUnknownReaction = errors.New("unknown reaction")
	errReactionInLobby = errors.New("reactions are only available during a game")
)

type ReactionEvent struct {
	Seq      int
	PlayerID string
	Reaction domain.Reaction
}

type reactionBucket struct {
	nextFree time.Time
}

func (g *Game) React(playerID, reaction string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if !domain.IsReaction(reaction) {
		return errUnknownReaction
	}
	if !g.hasPlayerLocked(playerID) {
		return errNotSeated
	}
	if g.phase == PhaseLobby || g.closed {
		return errReactionInLobby
	}
	if !g.takeReactionTokenLocked(playerID) {
		return ErrReactionTooSoon
	}

	g.reactionSeq++
	event := ReactionEvent{Seq: g.reactionSeq, PlayerID: playerID, Reaction: domain.Reaction(reaction)}
	for _, player := range g.players {
		if !player.Bot {
			g.publisher.PublishReaction(player.ID, event)
		}
	}
	return nil
}

func (g *Game) takeReactionTokenLocked(playerID string) bool {
	now := g.clock.Now()
	bucket := g.reactions[playerID]
	if bucket.nextFree.Before(now) {
		bucket.nextFree = now
	}
	if bucket.nextFree.Sub(now) > (reactionBurst-1)*reactionInterval {
		return false
	}
	bucket.nextFree = bucket.nextFree.Add(reactionInterval)
	g.reactions[playerID] = bucket
	return true
}

func (h *Hub) React(gameID, playerID, reaction string) error {
	game, ok := h.game(gameID)
	if !ok {
		return errNoSuchTable
	}
	return game.React(playerID, reaction)
}
