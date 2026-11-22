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
		{"standard card leads", []Card{hearts, clubs}, ptr(Hearts)},
		{"ace leads", []Card{ace, hearts}, nil},
		{"joker leads, then standard", []Card{joker, clubs, hearts}, ptr(Clubs)},
		{"joker leads, then ace", []Card{joker, ace, hearts}, nil},
		{"only jokers so far", []Card{joker, joker}, nil},
		{"standard leads, ace follows", []Card{hearts, ace}, ptr(Hearts)},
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

func ptr(s Suit) *Suit { return &s }

func deref(s *Suit) string {
	if s == nil {
		return "<none>"
	}
	return string(*s)
}
