package domain

import "testing"

func TestLeadSuitOf(t *testing.T) {
	ace := Card{ID: "Ace-0", Kind: Ace}
	joker := Card{ID: "Joker-0", Kind: Joker}
	hearts := Card{ID: "Hearts-5", Kind: Standard, Suit: Hearts, Rank: 5}
	clubs := Card{ID: "Clubs-9", Kind: Standard, Suit: Clubs, Rank: 9}

	tests := []struct {
		name  string
		cards []Card
		want  *Suit
	}{
		{"empty trick", nil, nil},
		{"standard card leads", []Card{hearts, clubs}, new(Hearts)},
		{"ace leads", []Card{ace, hearts}, nil},
		{"joker leads, then standard", []Card{joker, clubs, hearts}, new(Clubs)},
		{"joker leads, then ace", []Card{joker, ace, hearts}, nil},
		{"only jokers so far", []Card{joker, joker}, nil},
		{"standard leads, ace follows", []Card{hearts, ace}, new(Hearts)},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			plays := make([]TrickPlay, len(tt.cards))
			for i, card := range tt.cards {
				plays[i] = TrickPlay{PlayerID: string(rune('a' + i)), Card: card}
			}
			got := LeadSuitOf(plays)
			if (got == nil) != (tt.want == nil) || (got != nil && *got != *tt.want) {
				t.Fatalf("LeadSuitOf = %v, want %v", deref(got), deref(tt.want))
			}
		})
	}
}

func deref(s *Suit) string {
	if s == nil {
		return "<none>"
	}
	return string(*s)
}

func TestTrickWith(t *testing.T) {
	ace := Card{ID: "Ace-0", Kind: Ace}
	hearts := Card{ID: "Hearts-5", Kind: Standard, Suit: Hearts, Rank: 5}
	orig := Trick{Plays: make([]TrickPlay, 0, 4)}

	t1 := orig.With("a", hearts)
	if t1.LeadSuit == nil || *t1.LeadSuit != Hearts || len(t1.Plays) != 1 || len(orig.Plays) != 0 {
		t.Fatalf("unexpected trick %+v (orig %+v)", t1, orig)
	}
	if t2 := t1.With("b", ace); t2.LeadSuit == nil || *t2.LeadSuit != Hearts || len(t2.Plays) != 2 {
		t.Fatalf("unexpected trick %+v", t2)
	}
	if t3 := orig.With("a", ace); t3.LeadSuit != nil {
		t.Fatalf("ace lead should have no suit, got %v", *t3.LeadSuit)
	}
	if len(orig.Plays) != 0 || len(t1.Plays) != 1 {
		t.Fatal("With mutated its receiver")
	}
}

func TestLegalOrFirst(t *testing.T) {
	h5 := Card{ID: "Hearts-5", Kind: Standard, Suit: Hearts, Rank: 5}
	h9 := Card{ID: "Hearts-9", Kind: Standard, Suit: Hearts, Rank: 9}
	c3 := Card{ID: "Clubs-3", Kind: Standard, Suit: Clubs, Rank: 3}
	hand := []Card{h5, c3}
	lead := new(Hearts)

	if got := LegalOrFirst(hand, lead, h5); got != h5 {
		t.Fatalf("legal card changed: %v", got)
	}
	want := LegalCardsToPlay(hand, lead)[0]
	if got := LegalOrFirst(hand, lead, c3); got != want {
		t.Fatalf("got %v want %v", got, want)
	}
	if got := LegalOrFirst(hand, lead, h9); got != want {
		t.Fatalf("card not in hand: got %v want %v", got, want)
	}
}
