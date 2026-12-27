package application

import (
	"testing"
	"time"

	"trickster-backend/internal/domain"
)

// thinkingGame seats three humans with "a" dealing, so an ace flip leaves the
// trump choice and the first bid to different players.
func thinkingGame(t *testing.T) (*Game, *recordingPublisher, *fakeClock) {
	t.Helper()
	publisher := &recordingPublisher{views: map[string]View{}}
	clock := newFakeClock()
	game := NewGame("T", "a", 3, false, publisher, clock)
	game.newDeck = func() []domain.Card {
		deck := domain.CreateDeck()
		for i, card := range deck {
			if card.Kind == domain.Ace {
				deck[i], deck[3] = deck[3], deck[i]
				break
			}
		}
		return deck
	}
	for _, id := range []string{"a", "b", "c"} {
		if err := game.Join(id, id); err != nil {
			t.Fatal(err)
		}
	}
	for _, id := range []string{"b", "c"} {
		if err := game.SetReady(id, true); err != nil {
			t.Fatal(err)
		}
	}
	clock.Advance(time.Hour)
	if err := game.Start("a"); err != nil {
		t.Fatal(err)
	}
	return game, publisher, clock
}

func (g *Game) spentBy(id string) (time.Duration, int) {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.thinking.spent[id], g.thinking.moves[id]
}

func expectSpent(t *testing.T, game *Game, id string, total time.Duration, moves int) {
	t.Helper()
	if gotTotal, gotMoves := game.spentBy(id); gotTotal != total || gotMoves != moves {
		t.Fatalf("%s spent %v on %d moves, want %v on %d", id, gotTotal, gotMoves, total, moves)
	}
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func playFirstLegal(t *testing.T, game *Game, publisher *recordingPublisher, id string) {
	t.Helper()
	must(t, game.PlayCard(id, publisher.last(id).LegalCardIDs[0]))
}

func TestThinkingTimeCoversEachPhaseButNoPauses(t *testing.T) {
	game, publisher, clock := thinkingGame(t)
	view := publisher.last("a")
	if view.Phase != PhaseChoosingTrump {
		t.Fatalf("phase %s, want %s", view.Phase, PhaseChoosingTrump)
	}

	clock.Advance(3 * time.Second)
	must(t, game.ChooseTrump("a", domain.Hearts))
	expectSpent(t, game, "a", 3*time.Second, 1)

	for i, id := range []string{"b", "c", "a"} {
		clock.Advance(time.Duration(i+1) * time.Second)
		must(t, game.PlaceBid(id, 0))
	}
	expectSpent(t, game, "b", time.Second, 1)

	first := *publisher.last("a").TurnPlayerID
	for range 3 {
		clock.Advance(time.Second)
		playFirstLegal(t, game, publisher, *publisher.last("a").TurnPlayerID)
	}
	expectSpent(t, game, first, 2*time.Second, 2)
	a, _ := game.spentBy("a")
	b, _ := game.spentBy("b")
	c, _ := game.spentBy("c")

	clock.Advance(trickCompletePause + roundScoredPause)
	if got := publisher.last("a"); got.RoundNumber != 2 || got.ThinkingTimes != nil {
		t.Fatalf("round %d, thinking times %v; want round 2 and none before game over", got.RoundNumber, got.ThinkingTimes)
	}
	for id, want := range map[string]time.Duration{"a": a, "b": b, "c": c} {
		if got, _ := game.spentBy(id); got != want {
			t.Fatalf("%s gained %v during the pauses", id, got-want)
		}
	}
}

func TestThinkingTimeSkipsDisconnectionAndSurvivesRejectedMoves(t *testing.T) {
	game, _, clock := thinkingGame(t)

	clock.Advance(2 * time.Second)
	game.Disconnect("a")
	clock.Advance(time.Minute)
	must(t, game.Reconnect("a"))
	clock.Advance(time.Second)
	if err := game.ChooseTrump("a", domain.Suit("nope")); err == nil {
		t.Fatal("accepted a bad suit")
	}
	clock.Advance(time.Second)
	game.Disconnect("b")
	must(t, game.ChooseTrump("a", domain.Hearts))

	expectSpent(t, game, "a", 4*time.Second, 1)
	clock.Advance(time.Minute)
	must(t, game.Reconnect("b"))
	clock.Advance(5 * time.Second)
	must(t, game.PlaceBid("b", 0))
	expectSpent(t, game, "b", 5*time.Second, 1)
}

func TestThinkingTimeIsSentAtGameOverForHumansOnly(t *testing.T) {
	hub, publisher, clock := newTestHubWithClock(t)
	startWithBots(t, hub)

	for step := 0; publisher.last("host").Phase != PhaseFinished; step++ {
		if step > 10000 {
			t.Fatalf("game never finished, stuck in %s", publisher.last("host").Phase)
		}
		if view := publisher.last("host"); view.ThinkingTimes != nil {
			t.Fatalf("thinking times sent during %s", view.Phase)
		}
		if view := publisher.last("host"); view.TurnPlayerID != nil && *view.TurnPlayerID == "host" {
			clock.Advance(2 * time.Second)
		}
		if !actForHost(t, hub, publisher.last("host")) {
			clock.advanceToNext()
		}
	}

	times := publisher.last("host").ThinkingTimes
	if len(times) != 1 || times[0].PlayerID != "host" || times[0].Moves == 0 ||
		times[0].Total != time.Duration(times[0].Moves)*2*time.Second {
		t.Fatalf("thinking times = %+v, want only the host at 2s a move", times)
	}
}
