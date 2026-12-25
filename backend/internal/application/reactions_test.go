package application

import (
	"errors"
	"testing"
	"time"
)

func startedReactionTable(t *testing.T) (*Hub, *recordingPublisher, *fakeClock) {
	t.Helper()
	hub, publisher, clock := newTestHubWithClock(t)
	if err := hub.Create("T", "host", "Host", 3, false); err != nil {
		t.Fatal(err)
	}
	if err := hub.Join("T", "p2", "Two"); err != nil {
		t.Fatal(err)
	}
	if err := hub.AddBot("T", "host"); err != nil {
		t.Fatal(err)
	}
	if err := hub.SetReady("T", "p2", true); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { hub.Cancel("T", "host") })
	return hub, publisher, clock
}

func TestReactionsAreRejectedInTheLobby(t *testing.T) {
	hub, _, _ := startedReactionTable(t)
	if err := hub.React("T", "host", "clap"); err == nil {
		t.Fatal("expected reactions to be rejected before the game starts")
	}
}

func TestReactionIsBroadcastToEveryHuman(t *testing.T) {
	hub, publisher, _ := startedReactionTable(t)
	if err := hub.Start("T", "host"); err != nil {
		t.Fatal(err)
	}
	if err := hub.React("T", "p2", "fire"); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"host", "p2"} {
		got := publisher.reactionsFor(id)
		if len(got) != 1 || got[0].PlayerID != "p2" || got[0].Reaction != "fire" || got[0].Seq != 1 {
			t.Fatalf("%s received %+v, want one fire from p2", id, got)
		}
	}
}

func TestReactionValidation(t *testing.T) {
	hub, _, _ := startedReactionTable(t)
	if err := hub.Start("T", "host"); err != nil {
		t.Fatal(err)
	}
	if err := hub.React("T", "host", "<script>"); err == nil {
		t.Error("expected an unknown reaction to be rejected")
	}
	if err := hub.React("T", "stranger", "clap"); err == nil {
		t.Error("expected a player who is not seated to be rejected")
	}
	if err := hub.React("nope", "host", "clap"); err == nil {
		t.Error("expected an unknown table to be rejected")
	}
}

func TestReactionsAreRateLimitedPerPlayer(t *testing.T) {
	hub, publisher, clock := startedReactionTable(t)
	if err := hub.Start("T", "host"); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < reactionBurst; i++ {
		if err := hub.React("T", "host", "clap"); err != nil {
			t.Fatalf("reaction %d within the burst: %v", i+1, err)
		}
	}
	if err := hub.React("T", "host", "clap"); !errors.Is(err, ErrReactionTooSoon) {
		t.Fatalf("reaction past the burst: got %v, want ErrReactionTooSoon", err)
	}
	if err := hub.React("T", "p2", "wow"); err != nil {
		t.Fatalf("another player should have their own allowance: %v", err)
	}

	clock.Advance(reactionInterval - time.Millisecond)
	if err := hub.React("T", "host", "clap"); !errors.Is(err, ErrReactionTooSoon) {
		t.Fatalf("just before a token refills: got %v, want ErrReactionTooSoon", err)
	}
	clock.Advance(time.Millisecond)
	if err := hub.React("T", "host", "clap"); err != nil {
		t.Fatalf("after a token refills: %v", err)
	}
	if got := len(publisher.reactionsFor("p2")); got != reactionBurst+2 {
		t.Fatalf("p2 received %d reactions, want %d", got, reactionBurst+2)
	}
}
