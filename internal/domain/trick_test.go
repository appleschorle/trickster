package domain

import "testing"

func TestLeadSuitOf(t *testing.T) {
	wizard := Card{ID: "Wizard-0", Kind: Wizard}
	jester := Card{ID: "Jester-0", Kind: Jester}
	hearts := Card{ID: "Hearts-5", Kind: Standard, Suit: Hearts, Rank: 5}
	clubs := Card{ID: "Clubs-9", Kind: Standard, Suit: Clubs, Rank: 9}

	tests := []struct {
		name  string
		cards []Card
		want  *Suit
	}{
		{"empty trick", nil, nil},
		{"standard card leads", []Card{hearts, clubs}, ptr(Hearts)},
		{"wizard leads", []Card{wizard, hearts}, nil},
		{"jester leads, then standard", []Card{jester, clubs, hearts}, ptr(Clubs)},
		{"jester leads, then wizard", []Card{jester, wizard, hearts}, nil},
		{"only jesters so far", []Card{jester, jester}, nil},
		{"standard leads, wizard follows", []Card{hearts, wizard}, ptr(Hearts)},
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
