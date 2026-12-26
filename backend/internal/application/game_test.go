package application

import (
	"slices"
	"sync"
	"testing"

	"trickster-backend/internal/domain"
)

type recordingPublisher struct {
	mu        sync.Mutex
	views     map[string]View
	reactions map[string][]ReactionEvent
}

func (p *recordingPublisher) PublishReaction(playerID string, event ReactionEvent) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.reactions == nil {
		p.reactions = map[string][]ReactionEvent{}
	}
	p.reactions[playerID] = append(p.reactions[playerID], event)
}

func (p *recordingPublisher) reactionsFor(playerID string) []ReactionEvent {
	p.mu.Lock()
	defer p.mu.Unlock()
	return append([]ReactionEvent(nil), p.reactions[playerID]...)
}

func (p *recordingPublisher) PublishState(playerID string, view View) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.views[playerID] = view
}

func (p *recordingPublisher) ReleaseSeats([]string) {}

func (p *recordingPublisher) last(playerID string) View {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.views[playerID]
}

func newTestHub(t *testing.T) (*Hub, *recordingPublisher) {
	t.Helper()
	hub, publisher, _ := newTestHubWithClock(t)
	return hub, publisher
}

func newTestHubWithClock(t *testing.T) (*Hub, *recordingPublisher, *fakeClock) {
	t.Helper()
	publisher := &recordingPublisher{views: map[string]View{}}
	clock := newFakeClock()
	return NewHub(publisher, publisher, clock), publisher, clock
}

func TestCreateRejectsBadTableSize(t *testing.T) {
	hub, _ := newTestHub(t)
	for _, seats := range []int{domain.MinPlayers - 1, domain.MaxPlayers + 1} {
		if err := hub.Create("T", "host", "Host", seats, false); err == nil {
			t.Errorf("seats %d: expected an error", seats)
		}
	}
}

func TestTableSizeLimitsJoinsAndBots(t *testing.T) {
	hub, publisher := newTestHub(t)
	if err := hub.Create("T", "host", "Host", 3, false); err != nil {
		t.Fatal(err)
	}
	if got := publisher.last("host").MaxPlayers; got != 3 {
		t.Fatalf("MaxPlayers = %d, want 3", got)
	}
	if err := hub.Join("T", "p2", "Two"); err != nil {
		t.Fatal(err)
	}
	if err := hub.AddBot("T", "host"); err != nil {
		t.Fatal(err)
	}
	if err := hub.Join("T", "p4", "Four"); err == nil {
		t.Fatal("expected a full table to reject a join")
	}
	if err := hub.AddBot("T", "host"); err == nil {
		t.Fatal("expected a full table to reject a bot")
	}
}

func TestCreateDefaultsToLargestTable(t *testing.T) {
	hub, publisher := newTestHub(t)
	if err := hub.Create("T", "host", "Host", 0, false); err != nil {
		t.Fatal(err)
	}
	if got := publisher.last("host").MaxPlayers; got != domain.MaxPlayers {
		t.Fatalf("MaxPlayers = %d, want %d", got, domain.MaxPlayers)
	}
}

func TestStartWaitsForEveryoneReady(t *testing.T) {
	hub, publisher := newTestHub(t)
	if err := hub.Create("T", "host", "Host", 4, false); err != nil {
		t.Fatal(err)
	}
	if err := hub.Join("T", "p2", "Two"); err != nil {
		t.Fatal(err)
	}
	if err := hub.AddBot("T", "host"); err != nil {
		t.Fatal(err)
	}

	view := publisher.last("host")
	if view.CanStart {
		t.Fatal("CanStart should be false while a player is not ready")
	}
	for _, player := range view.Players {
		wantReady := player.ID != "p2"
		if player.Ready != wantReady {
			t.Errorf("player %s ready = %v, want %v", player.Name, player.Ready, wantReady)
		}
	}
	if err := hub.Start("T", "host"); err == nil {
		t.Fatal("expected Start to fail before everyone is ready")
	}

	if err := hub.SetReady("T", "host", true); err == nil {
		t.Fatal("expected the host to be unable to toggle ready")
	}
	if err := hub.SetReady("T", "p2", true); err != nil {
		t.Fatal(err)
	}
	if !publisher.last("host").CanStart {
		t.Fatal("CanStart should be true once everyone is ready")
	}
	if err := hub.SetReady("T", "p2", false); err != nil {
		t.Fatal(err)
	}
	if publisher.last("host").CanStart {
		t.Fatal("CanStart should be false after a player un-readies")
	}
	if err := hub.SetReady("T", "p2", true); err != nil {
		t.Fatal(err)
	}
	if err := hub.Start("T", "host"); err != nil {
		t.Fatal(err)
	}
	if err := hub.SetReady("T", "p2", false); err == nil {
		t.Fatal("expected ready changes to be rejected after the game starts")
	}
}

func TestUnseenCountsOwnHandAndTrump(t *testing.T) {
	hub, publisher := newTestHub(t)
	if err := hub.Create("T", "host", "Host", 3, false); err != nil {
		t.Fatal(err)
	}
	if err := hub.AddBot("T", "host"); err != nil {
		t.Fatal(err)
	}
	if err := hub.AddBot("T", "host"); err != nil {
		t.Fatal(err)
	}
	if lobby := publisher.last("host").Unseen; lobby != (domain.UnseenSpecials{}) {
		t.Fatalf("lobby Unseen = %+v, want zero", lobby)
	}
	if err := hub.Start("T", "host"); err != nil {
		t.Fatal(err)
	}

	view := publisher.last("host")
	seen := append([]domain.Card{}, view.Hand...)
	if view.TrumpCard != nil {
		seen = append(seen, *view.TrumpCard)
	}
	if want := domain.CountUnseenSpecials(seen); view.Unseen != want {
		t.Fatalf("Unseen = %+v, want %+v", view.Unseen, want)
	}
	hub.Cancel("T", "host")
}

func biddingGame(noMatchingBids bool) *Game {
	g := NewGame("T", "a", 3, noMatchingBids, &recordingPublisher{views: map[string]View{}}, newFakeClock())
	g.phase = PhaseBidding
	g.roundNumber = 3
	g.turnOrder = []string{"a", "b", "c"}
	one, zero := 1, 0
	g.standings = map[string]PlayerStanding{"a": {PlayerID: "a", Bid: &one}, "b": {PlayerID: "b", Bid: &zero}, "c": {PlayerID: "c"}}
	g.turnPointer = 2
	return g
}

func TestLastBidCannotMatchTricksWhenEnabled(t *testing.T) {
	g := biddingGame(true)
	if err := g.placeBidLocked("c", 2); err == nil {
		t.Fatal("expected bid making the total equal the trick count to be rejected")
	}
	if err := g.placeBidLocked("c", 3); err != nil {
		t.Fatalf("expected other bids to be allowed: %v", err)
	}
}

func TestLastBidMayMatchTricksWhenDisabled(t *testing.T) {
	g := biddingGame(false)
	if err := g.placeBidLocked("c", 2); err != nil {
		t.Fatalf("expected matching bid to be allowed: %v", err)
	}
}

func TestOnlyLastBidderIsRestricted(t *testing.T) {
	g := biddingGame(true)
	g.turnPointer = 1
	if _, ok := g.forbiddenBidLocked(); ok {
		t.Fatal("expected no restriction before the last bidder")
	}
}

func TestTrumpIsClearedWhileTheDealerChoosesAfterAnAceFlip(t *testing.T) {
	hub, publisher, clock := newTestHubWithClock(t)
	rounds := 0
	hub.configure = func(g *Game) {
		g.newDeck = func() []domain.Card {
			rounds++
			deck := domain.CreateDeck()
			if rounds == 2 {
				ace := slices.IndexFunc(deck, func(c domain.Card) bool { return c.Kind == domain.Ace })
				deck[3*rounds], deck[ace] = deck[ace], deck[3*rounds]
			}
			return deck
		}
	}
	if err := hub.Create("T", "host", "Host", 3, false); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"p2", "p3"} {
		if err := hub.Join("T", id, id); err != nil {
			t.Fatal(err)
		}
		if err := hub.SetReady("T", id, true); err != nil {
			t.Fatal(err)
		}
	}
	if err := hub.Start("T", "host"); err != nil {
		t.Fatal(err)
	}
	if publisher.last("host").TrumpSuit == nil {
		t.Fatal("round 1 should have a fixed trump suit")
	}

	for range 3 {
		turn := *publisher.last("host").TurnPlayerID
		if err := hub.PlaceBid("T", turn, 0); err != nil {
			t.Fatal(err)
		}
	}
	for range 3 {
		turn := *publisher.last("host").TurnPlayerID
		if err := hub.PlayCard("T", turn, publisher.last(turn).LegalCardIDs[0]); err != nil {
			t.Fatal(err)
		}
	}
	clock.Advance(trickCompletePause + roundScoredPause)

	view := publisher.last("host")
	if view.Phase != PhaseChoosingTrump {
		t.Fatalf("round 2 phase %s, want choosing-trump", view.Phase)
	}
	if view.TrumpSuit != nil {
		t.Fatalf("round 1's trump %s is still shown while the dealer chooses", *view.TrumpSuit)
	}
}
