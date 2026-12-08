package ws

import (
	"io"
	"log/slog"
	"testing"

	"trickster-backend/internal/adapters/clock"
)

func TestReleaseSeatsForgetsDisconnectedSessions(t *testing.T) {
	s := NewServer(slog.New(slog.NewTextHandler(io.Discard, nil)), clock.Real{})
	gone := &session{id: "gone", gameID: "T", playerID: "p1"}
	s.sessions["gone"] = gone
	s.seats["p1"] = gone

	s.ReleaseSeats([]string{"p1", "unknown"})

	if len(s.sessions) != 0 || len(s.seats) != 0 {
		t.Fatalf("sessions=%d seats=%d, want both empty", len(s.sessions), len(s.seats))
	}
}
