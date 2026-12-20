package application

import (
	"slices"
	"testing"
)

func playerIDs(view View) []string {
	ids := make([]string, len(view.Players))
	for i, player := range view.Players {
		ids[i] = player.ID
	}
	return ids
}

func seatingLobby(t *testing.T) (*Hub, *recordingPublisher) {
	t.Helper()
	hub, publisher := newTestHub(t)
	if err := hub.Create("T", "host", "Host", 4, false); err != nil {
		t.Fatal(err)
	}
	if err := hub.Join("T", "p2", "Two"); err != nil {
		t.Fatal(err)
	}
	if err := hub.Join("T", "p3", "Three"); err != nil {
		t.Fatal(err)
	}
	return hub, publisher
}

func TestHostMovesSeatAndEveryoneSeesIt(t *testing.T) {
	hub, publisher := seatingLobby(t)

	if err := hub.MoveSeat("T", "host", "p3", 0); err != nil {
		t.Fatal(err)
	}
	want := []string{"p3", "host", "p2"}
	for _, viewer := range []string{"host", "p2", "p3"} {
		if got := playerIDs(publisher.last(viewer)); !slices.Equal(got, want) {
			t.Errorf("%s sees %v, want %v", viewer, got, want)
		}
	}
	if got := publisher.last("p3").HostPlayerID; got != "host" {
		t.Errorf("host changed to %s after a move", got)
	}
}

func TestMoveSeatRejections(t *testing.T) {
	hub, publisher := seatingLobby(t)

	cases := []struct {
		name, requester, player string
		toIndex                 int
	}{
		{name: "not the host", requester: "p2", player: "p2", toIndex: 0},
		{name: "unknown player", requester: "host", player: "nobody", toIndex: 0},
		{name: "negative index", requester: "host", player: "p2", toIndex: -1},
		{name: "index past the end", requester: "host", player: "p2", toIndex: 3},
	}
	for _, c := range cases {
		if err := hub.MoveSeat("T", c.requester, c.player, c.toIndex); err == nil {
			t.Errorf("%s: expected an error", c.name)
		}
	}
	if err := hub.MoveSeat("NOPE", "host", "p2", 0); err == nil {
		t.Error("unknown table: expected an error")
	}
	if got := playerIDs(publisher.last("host")); !slices.Equal(got, []string{"host", "p2", "p3"}) {
		t.Fatalf("rejected moves changed the order to %v", got)
	}
}

func TestShuffleSeats(t *testing.T) {
	hub, publisher := seatingLobby(t)

	if err := hub.ShuffleSeats("T", "p2"); err == nil {
		t.Fatal("expected a non-host shuffle to be rejected")
	}
	before := playerIDs(publisher.last("host"))
	if err := hub.ShuffleSeats("T", "host"); err != nil {
		t.Fatal(err)
	}
	after := playerIDs(publisher.last("p2"))
	if slices.Equal(after, before) {
		t.Fatalf("shuffle kept the order %v", after)
	}
	sorted := slices.Sorted(slices.Values(after))
	if !slices.Equal(sorted, []string{"host", "p2", "p3"}) {
		t.Fatalf("shuffle lost or duplicated players: %v", after)
	}
	if got := publisher.last("p2").HostPlayerID; got != "host" {
		t.Errorf("host changed to %s after a shuffle", got)
	}
}

func TestSeatingIsLockedOnceTheGameStarts(t *testing.T) {
	hub, _ := seatingLobby(t)
	for _, id := range []string{"p2", "p3"} {
		if err := hub.SetReady("T", id, true); err != nil {
			t.Fatal(err)
		}
	}
	if err := hub.Start("T", "host"); err != nil {
		t.Fatal(err)
	}
	if err := hub.MoveSeat("T", "host", "p2", 0); err == nil {
		t.Error("expected MoveSeat to be rejected after the start")
	}
	if err := hub.ShuffleSeats("T", "host"); err == nil {
		t.Error("expected ShuffleSeats to be rejected after the start")
	}
	hub.Cancel("T", "host")
}

func TestSeatOrderDecidesDealerAndFirstBidder(t *testing.T) {
	hub, publisher := seatingLobby(t)
	if err := hub.MoveSeat("T", "host", "p3", 0); err != nil {
		t.Fatal(err)
	}
	if err := hub.MoveSeat("T", "host", "host", 2); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"p2", "p3"} {
		if err := hub.SetReady("T", id, true); err != nil {
			t.Fatal(err)
		}
	}
	if err := hub.Start("T", "host"); err != nil {
		t.Fatal(err)
	}

	view := publisher.last("host")
	if got := playerIDs(view); !slices.Equal(got, []string{"p3", "p2", "host"}) {
		t.Fatalf("seat order after start = %v", got)
	}
	if view.DealerPlayerID == nil || *view.DealerPlayerID != "p3" {
		t.Fatalf("dealer = %v, want p3", view.DealerPlayerID)
	}
	want := "p2"
	if view.Phase == PhaseChoosingTrump {
		want = "p3"
	}
	if view.TurnPlayerID == nil || *view.TurnPlayerID != want {
		t.Fatalf("%s: turn = %v, want %s", view.Phase, view.TurnPlayerID, want)
	}
	hub.Cancel("T", "host")
}
