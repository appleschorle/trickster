package domain

import (
	"slices"
	"testing"
)

func seatIDs(players []Player) []string {
	ids := make([]string, len(players))
	for i, player := range players {
		ids[i] = player.ID
	}
	return ids
}

func seatedPlayers(ids ...string) []Player {
	players := make([]Player, len(ids))
	for i, id := range ids {
		players[i] = Player{ID: id, Name: id}
	}
	return players
}

func TestMoveSeat(t *testing.T) {
	cases := []struct {
		id      string
		toIndex int
		want    []string
	}{
		{id: "a", toIndex: 2, want: []string{"b", "c", "a", "d"}},
		{id: "d", toIndex: 0, want: []string{"d", "a", "b", "c"}},
		{id: "b", toIndex: 2, want: []string{"a", "c", "b", "d"}},
		{id: "c", toIndex: 1, want: []string{"a", "c", "b", "d"}},
		{id: "b", toIndex: 1, want: []string{"a", "b", "c", "d"}},
	}
	for _, c := range cases {
		players := seatedPlayers("a", "b", "c", "d")
		got, err := MoveSeat(players, c.id, c.toIndex)
		if err != nil {
			t.Fatalf("MoveSeat(%s, %d): %v", c.id, c.toIndex, err)
		}
		if ids := seatIDs(got); !slices.Equal(ids, c.want) {
			t.Errorf("MoveSeat(%s, %d) = %v, want %v", c.id, c.toIndex, ids, c.want)
		}
		if ids := seatIDs(players); !slices.Equal(ids, []string{"a", "b", "c", "d"}) {
			t.Errorf("MoveSeat mutated its input: %v", ids)
		}
	}
}

func TestMoveSeatRejectsBadInput(t *testing.T) {
	players := seatedPlayers("a", "b", "c")
	for _, c := range []struct {
		id      string
		toIndex int
	}{
		{id: "z", toIndex: 0},
		{id: "a", toIndex: -1},
		{id: "a", toIndex: 3},
	} {
		if _, err := MoveSeat(players, c.id, c.toIndex); err == nil {
			t.Errorf("MoveSeat(%s, %d): expected an error", c.id, c.toIndex)
		}
	}
}

func TestShuffleSeatsAlwaysChangesTheOrder(t *testing.T) {
	players := seatedPlayers("a", "b")
	for range 50 {
		got := ShuffleSeats(players)
		if ids := seatIDs(got); !slices.Equal(ids, []string{"b", "a"}) {
			t.Fatalf("ShuffleSeats = %v, want [b a]", ids)
		}
	}
	if ids := seatIDs(players); !slices.Equal(ids, []string{"a", "b"}) {
		t.Fatalf("ShuffleSeats mutated its input: %v", ids)
	}
}

func TestShuffleSeatsKeepsEveryone(t *testing.T) {
	players := seatedPlayers("a", "b", "c", "d", "e")
	got := seatIDs(ShuffleSeats(players))
	slices.Sort(got)
	if !slices.Equal(got, []string{"a", "b", "c", "d", "e"}) {
		t.Fatalf("ShuffleSeats lost or duplicated players: %v", got)
	}
	if got := ShuffleSeats(seatedPlayers("a")); len(got) != 1 || got[0].ID != "a" {
		t.Fatalf("ShuffleSeats of one player = %v", seatIDs(got))
	}
}
