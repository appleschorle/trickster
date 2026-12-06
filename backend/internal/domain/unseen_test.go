package domain

import "testing"

func TestCountUnseenSpecials(t *testing.T) {
	seen := []Card{
		{ID: "Ace-0", Kind: Ace},
		{ID: "Joker-1", Kind: Joker},
		{ID: "Joker-2", Kind: Joker},
		{ID: "Hearts-5", Kind: Standard, Suit: Hearts, Rank: 5},
	}
	got := CountUnseenSpecials(seen)
	want := UnseenSpecials{Aces: AcesPerDeck - 1, Jokers: JokersPerDeck - 2}
	if got != want {
		t.Fatalf("got %+v, want %+v", got, want)
	}
	if got := CountUnseenSpecials(nil); got != (UnseenSpecials{Aces: AcesPerDeck, Jokers: JokersPerDeck}) {
		t.Fatalf("nothing seen: got %+v", got)
	}
}
