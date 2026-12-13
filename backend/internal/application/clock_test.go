package application

import (
	"testing"
	"time"

	"trickster-backend/internal/domain"
)

func TestLobbyDisconnectIsRemovedAfterGrace(t *testing.T) {
	hub, publisher, clock := newTestHubWithClock(t)
	if err := hub.Create("T", "host", "Host", 4, false); err != nil {
		t.Fatal(err)
	}
	if err := hub.Join("T", "p2", "Two"); err != nil {
		t.Fatal(err)
	}

	hub.Disconnect("T", "p2")
	clock.Advance(lobbyGrace - time.Millisecond)
	if got := len(publisher.last("host").Players); got != 2 {
		t.Fatalf("players before grace = %d, want 2", got)
	}

	clock.Advance(time.Millisecond)
	if got := len(publisher.last("host").Players); got != 1 {
		t.Fatalf("players after grace = %d, want 1", got)
	}
}

func TestAbandonedGameIsClosed(t *testing.T) {
	hub, _, clock := newTestHubWithClock(t)
	startWithBots(t, hub)

	hub.Disconnect("T", "host")
	clock.Advance(abandonedAfter)

	if _, ok := hub.game("T"); ok {
		t.Fatal("expected the abandoned table to be closed")
	}
}

func TestRoundScoredPausesBeforeNextRound(t *testing.T) {
	hub, publisher, clock := newTestHubWithClock(t)
	startWithBots(t, hub)

	for step := 0; publisher.last("host").Phase != PhaseRoundScored; step++ {
		if step > 100 {
			t.Fatalf("round 1 never finished, stuck in %s", publisher.last("host").Phase)
		}
		if !actForHost(t, hub, publisher.last("host")) {
			clock.Advance(100 * time.Millisecond)
		}
	}

	clock.Advance(roundScoredPause - time.Millisecond)
	if view := publisher.last("host"); view.Phase != PhaseRoundScored || view.RoundNumber != 1 {
		t.Fatalf("before the pause ends: phase %s round %d, want %s round 1", view.Phase, view.RoundNumber, PhaseRoundScored)
	}

	clock.Advance(time.Millisecond)
	if got := publisher.last("host").RoundNumber; got != 2 {
		t.Fatalf("after the pause: round %d, want 2", got)
	}
}

func startWithBots(t *testing.T, hub *Hub) {
	t.Helper()
	if err := hub.Create("T", "host", "Host", domain.MinPlayers, false); err != nil {
		t.Fatal(err)
	}
	for i := 1; i < domain.MinPlayers; i++ {
		if err := hub.AddBot("T", "host"); err != nil {
			t.Fatal(err)
		}
	}
	if err := hub.Start("T", "host"); err != nil {
		t.Fatal(err)
	}
}

// actForHost makes a legal move if it is the host's turn and reports whether it did.
func actForHost(t *testing.T, hub *Hub, view View) bool {
	t.Helper()
	if view.TurnPlayerID == nil || *view.TurnPlayerID != "host" {
		return false
	}
	var err error
	switch view.Phase {
	case PhaseChoosingTrump:
		err = hub.ChooseTrump("T", "host", domain.Hearts)
	case PhaseBidding:
		bid := 0
		if view.ForbiddenBid != nil && *view.ForbiddenBid == 0 {
			bid = 1
		}
		err = hub.PlaceBid("T", "host", bid)
	case PhasePlaying:
		err = hub.PlayCard("T", "host", view.LegalCardIDs[0])
	default:
		return false
	}
	if err != nil {
		t.Fatal(err)
	}
	return true
}

func TestFinishedGameKeepsEveryRoundResult(t *testing.T) {
	hub, publisher, clock := newTestHubWithClock(t)
	startWithBots(t, hub)

	for step := 0; publisher.last("host").Phase != PhaseFinished; step++ {
		if step > 10000 {
			t.Fatalf("game never finished, stuck in %s", publisher.last("host").Phase)
		}
		if !actForHost(t, hub, publisher.last("host")) {
			clock.Advance(time.Second)
		}
	}

	view := publisher.last("host")
	for id, standing := range view.Standings {
		if len(standing.Rounds) != view.TotalRounds {
			t.Fatalf("%s has %d round results, want %d", id, len(standing.Rounds), view.TotalRounds)
		}
		total := 0
		for i, round := range standing.Rounds {
			if want := domain.CalculateRoundScore(round.Bid, round.TricksWon); round.Points != want {
				t.Fatalf("%s round %d: %d points, want %d", id, i+1, round.Points, want)
			}
			total += round.Points
		}
		if total != standing.Score {
			t.Fatalf("%s rounds add up to %d, score is %d", id, total, standing.Score)
		}
	}
}
