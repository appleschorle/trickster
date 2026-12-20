package application

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"log/slog"
	"sync"
	"time"
)

var anonymousKey = func() []byte {
	key := make([]byte, 32)
	if _, err := rand.Read(key); err != nil {
		panic("crypto/rand failed: " + err.Error())
	}
	return key
}()

// Keyed with a per-process random secret so logged ids can't be linked back to
// session cookies or table codes, nor across restarts.
func AnonymousID(value string) string {
	mac := hmac.New(sha256.New, anonymousKey)
	mac.Write([]byte(value))
	return hex.EncodeToString(mac.Sum(nil))[:12]
}

func discardLogger() *slog.Logger {
	return slog.New(slog.NewTextHandler(io.Discard, nil))
}

func (h *Hub) SetUsageLogger(logger *slog.Logger) {
	h.usage = logger
}

type usageTracker struct {
	next  Publisher
	log   *slog.Logger
	clock Clock
	table string

	mu        sync.Mutex
	phase     GamePhase
	humans    int
	bots      int
	startedAt time.Time
}

func newUsageTracker(next Publisher, log *slog.Logger, gameID string, clock Clock) *usageTracker {
	return &usageTracker{next: next, log: log, clock: clock, table: AnonymousID(gameID), phase: PhaseLobby}
}

func (t *usageTracker) PublishState(playerID string, view View) {
	t.observe(view)
	t.next.PublishState(playerID, view)
}

func (t *usageTracker) PublishReaction(playerID string, event ReactionEvent) {
	t.next.PublishReaction(playerID, event)
}

func (t *usageTracker) observe(view View) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if view.Phase == t.phase {
		return
	}
	previous := t.phase
	t.phase = view.Phase
	if previous == PhaseLobby {
		t.humans, t.bots = 0, 0
		for _, player := range view.Players {
			if player.Bot {
				t.bots++
			} else {
				t.humans++
			}
		}
		t.startedAt = t.clock.Now()
		t.log.Info("game_started", "table", t.table, "humans", t.humans, "bots", t.bots, "rounds", view.TotalRounds)
	}
	if view.Phase == PhaseFinished {
		t.log.Info("game_finished", "table", t.table, "humans", t.humans, "bots", t.bots,
			"rounds", view.RoundNumber, "duration_s", int(t.clock.Now().Sub(t.startedAt).Seconds()))
	}
}

func (t *usageTracker) closed(reason string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.log.Info("table_closed", "table", t.table, "reason", reason, "phase", string(t.phase))
}

func logTableClosed(game *Game, reason string) {
	if tracker, ok := game.publisher.(*usageTracker); ok {
		tracker.closed(reason)
	}
}
