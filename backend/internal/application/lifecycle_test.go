package application

import (
	"errors"
	"slices"
	"testing"
)

func seatThree(t *testing.T) (*Hub, *recordingPublisher) {
	t.Helper()
	hub, publisher := newTestHub(t)
	if err := hub.Create("T", "host", "Host", 0, false); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"p2", "p3"} {
		if err := hub.Join("T", id, id); err != nil {
			t.Fatal(err)
		}
	}
	return hub, publisher
}

func startThree(t *testing.T) (*Hub, *recordingPublisher) {
	t.Helper()
	hub, publisher := seatThree(t)
	for _, id := range []string{"p2", "p3"} {
		if err := hub.SetReady("T", id, true); err != nil {
			t.Fatal(err)
		}
	}
	if err := hub.Start("T", "host"); err != nil {
		t.Fatal(err)
	}
	return hub, publisher
}

func TestHostLeavingHandsTheTableToTheNextHuman(t *testing.T) {
	hub, publisher := seatThree(t)
	hub.Leave("T", "host")
	if got := publisher.last("p2").HostPlayerID; got != "p2" {
		t.Fatalf("host = %q, want p2", got)
	}
	hub.Leave("T", "p2")
	hub.Leave("T", "p3")
	if err := hub.Join("T", "late", "Late"); err != errNoSuchTable {
		t.Fatalf("joining an emptied table: %v, want errNoSuchTable", err)
	}
}

func TestRemoveBotOnlyRemovesBotsForTheHost(t *testing.T) {
	hub, publisher := newTestHub(t)
	if err := hub.Create("T", "host", "Host", 0, false); err != nil {
		t.Fatal(err)
	}
	if err := hub.Join("T", "p2", "Two"); err != nil {
		t.Fatal(err)
	}
	if err := hub.AddBot("T", "host"); err != nil {
		t.Fatal(err)
	}
	botID := publisher.last("host").Players[2].ID

	if err := hub.RemoveBot("T", "p2", botID); err == nil {
		t.Fatal("a guest removed a bot")
	}
	if err := hub.RemoveBot("T", "host", "p2"); err == nil {
		t.Fatal("the host removed a human through RemoveBot")
	}
	if err := hub.RemoveBot("T", "host", botID); err != nil {
		t.Fatal(err)
	}
	if got := len(publisher.last("host").Players); got != 2 {
		t.Fatalf("%d players after removing the bot, want 2", got)
	}
}

func TestRemovePlayerOnlyRemovesOtherHumansForTheHost(t *testing.T) {
	hub, publisher := seatThree(t)
	if err := hub.AddBot("T", "host"); err != nil {
		t.Fatal(err)
	}
	botID := publisher.last("host").Players[3].ID

	for _, c := range []struct{ requester, target, code string }{
		{"p2", "p3", "hostOnly"},
		{"host", "host", "cantRemoveSelf"},
		{"host", botID, "noSuchPlayer"},
		{"host", "nobody", "noSuchPlayer"},
	} {
		expectCode(t, hub.RemovePlayer("T", c.requester, c.target), c.code)
	}

	if err := hub.RemovePlayer("T", "host", "p2"); err != nil {
		t.Fatal(err)
	}
	if got := len(publisher.last("host").Players); got != 3 {
		t.Fatalf("%d players after the removal, want 3", got)
	}
	if err := hub.Reconnect("T", "p2"); err != errNotSeated {
		t.Fatalf("reconnect after removal: %v, want errNotSeated", err)
	}
	if err := hub.Join("T", "p2-again", "Two"); err != nil {
		t.Fatalf("a removed player may join again: %v", err)
	}
}

func TestRemovePlayerIsRejectedMidGame(t *testing.T) {
	hub, publisher := startThree(t)
	expectCode(t, hub.RemovePlayer("T", "host", "p2"), "gameStarted")
	if got := len(publisher.last("host").Players); got != 3 {
		t.Fatalf("%d players, want 3", got)
	}
}

func expectCode(t *testing.T, err error, code string) {
	t.Helper()
	var coded *Error
	if !errors.As(err, &coded) || coded.Code != code {
		t.Fatalf("error %v, want code %s", err, code)
	}
}

func TestCancelNeedsTheHostUnlessTheHostIsGone(t *testing.T) {
	hub, _ := seatThree(t)
	if _, err := hub.Cancel("T", "host"); err == nil {
		t.Fatal("cancelled a game that hasn't started")
	}

	hub, _ = startThree(t)
	if _, err := hub.Cancel("T", "p2"); err == nil {
		t.Fatal("a guest cancelled while the host is connected")
	}
	hub.Disconnect("T", "host")
	humans, err := hub.Cancel("T", "p2")
	if err != nil {
		t.Fatal(err)
	}
	slices.Sort(humans)
	if !slices.Equal(humans, []string{"host", "p2", "p3"}) {
		t.Fatalf("cancel released %v", humans)
	}
	if err := hub.Start("T", "host"); err != errNoSuchTable {
		t.Fatalf("table still reachable after cancel: %v", err)
	}
}

func TestPlayCardRejectsOutOfTurnAndUnknownCards(t *testing.T) {
	hub, publisher := startThree(t)
	if view := publisher.last("host"); view.Phase == PhaseChoosingTrump {
		if err := hub.ChooseTrump("T", *view.DealerPlayerID, "Spades"); err != nil {
			t.Fatal(err)
		}
	}
	for range publisher.last("host").Players {
		turn := *publisher.last("host").TurnPlayerID
		if err := hub.PlaceBid("T", turn, 0); err != nil {
			t.Fatalf("%s bidding: %v", turn, err)
		}
	}

	view := publisher.last("host")
	if view.Phase != PhasePlaying {
		t.Fatalf("phase %s, want playing", view.Phase)
	}
	turn := *view.TurnPlayerID
	other := "p2"
	if turn == other {
		other = "p3"
	}
	if err := hub.PlayCard("T", other, publisher.last(other).Hand[0].ID); err == nil {
		t.Fatal("played out of turn")
	}
	if err := hub.PlayCard("T", turn, publisher.last(other).Hand[0].ID); err == nil {
		t.Fatal("played a card from someone else's hand")
	}
	if err := hub.PlayCard("T", turn, publisher.last(turn).Hand[0].ID); err != nil {
		t.Fatal(err)
	}
	if got := len(publisher.last(turn).Hand); got != 0 {
		t.Fatalf("hand has %d cards after playing its only card", got)
	}
}

type firstViewRecorder struct {
	*recordingPublisher
	first *View
}

func (r *firstViewRecorder) PublishState(playerID string, view View) {
	if r.first == nil {
		r.first = &view
	}
	r.recordingPublisher.PublishState(playerID, view)
}

func TestPracticeTableStartsFullOfBotsWithoutALobby(t *testing.T) {
	publisher := &firstViewRecorder{recordingPublisher: &recordingPublisher{views: map[string]View{}}}
	hub := NewHub(publisher, publisher, newFakeClock())
	if err := hub.CreatePractice("T", "host", "Host", 5, true); err != nil {
		t.Fatal(err)
	}

	if publisher.first.Phase == PhaseLobby {
		t.Fatal("a practice table published a lobby state")
	}
	view := publisher.last("host")
	bots := 0
	for _, player := range view.Players {
		if player.Bot {
			bots++
		}
	}
	if view.RoundNumber != 1 || len(view.Players) != 5 || bots != 4 || !view.NoMatchingBids {
		t.Fatalf("round %d, %d players, %d bots, noMatchingBids %v", view.RoundNumber, len(view.Players), bots, view.NoMatchingBids)
	}
	if err := hub.Join("T", "p2", "Two"); !errors.Is(err, errGameStarted) {
		t.Fatalf("join = %v, want %v", err, errGameStarted)
	}
	if players, err := hub.Cancel("T", "host"); err != nil || len(players) != 1 {
		t.Fatalf("cancel = %v, %v", players, err)
	}
}

func TestPracticeTableIsValidatedLikeAnyOther(t *testing.T) {
	hub, _ := newTestHub(t)
	for _, c := range []struct {
		name  string
		seats int
	}{{"", 4}, {"Host", 9}} {
		if err := hub.CreatePractice("T", "host", c.name, c.seats, false); err == nil {
			t.Fatalf("name %q with %d seats was accepted", c.name, c.seats)
		}
	}
	if _, ok := hub.game("T"); ok {
		t.Fatal("a rejected practice table was kept")
	}
}
