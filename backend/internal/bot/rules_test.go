package bot

import (
	"testing"

	"trickster-backend/internal/domain"
)

func TestRulesDumpsAceUnderAnEarlierAce(t *testing.T) {
	hand := []domain.Card{ace(1), card(domain.Hearts, 2), card(domain.Clubs, 4)}
	trick := led("a", ace(0))

	if got := (Rules{}).Play(playView(hand, trick, nil, 0, 0)); got.Kind != domain.Ace {
		t.Fatalf("avoiding tricks after an ace was led: played %v, want the now harmless ace", got)
	}
}

func TestRulesDoesNotTryToWinWithASecondAce(t *testing.T) {
	hand := []domain.Card{ace(1), card(domain.Hearts, 2), card(domain.Clubs, 4)}
	trick := led("a", ace(0))

	if got := (Rules{}).Play(playView(hand, trick, nil, 2, 0)); got.Kind == domain.Ace {
		t.Fatalf("wanting tricks after an ace was led: played the second ace, which cannot win")
	}
}

func TestRulesDucksWithAJokerWhenEverythingElseWins(t *testing.T) {
	hand := []domain.Card{card(domain.Hearts, 12), card(domain.Hearts, 13), joker(0)}
	trick := domain.Trick{
		LeadSuit: suitPtr(domain.Hearts),
		Plays: []domain.TrickPlay{
			{PlayerID: "c", Card: card(domain.Hearts, 3)},
			{PlayerID: "a", Card: card(domain.Hearts, 5)},
		},
	}

	if got := (Rules{}).Play(playView(hand, trick, nil, 0, 0)); got.Kind != domain.Joker {
		t.Fatalf("last to play and on its bid: played %v, want the joker", got)
	}
}

func TestRulesKeepsTheJokerWhenALowCardDucks(t *testing.T) {
	hand := []domain.Card{card(domain.Hearts, 2), card(domain.Hearts, 13), joker(0)}
	trick := led("a", card(domain.Hearts, 9))

	if got := (Rules{}).Play(playView(hand, trick, nil, 0, 0)); got.Kind == domain.Joker {
		t.Fatalf("spent the joker although the 2 of hearts ducks")
	}
}

func TestRulesShedsTheHighestSafeCard(t *testing.T) {
	hand := []domain.Card{card(domain.Hearts, 2), card(domain.Hearts, 8), card(domain.Clubs, 4)}
	trick := led("a", card(domain.Hearts, 11))

	if got := (Rules{}).Play(playView(hand, trick, nil, 0, 0)); got.Rank != 8 {
		t.Fatalf("on its bid under a jack: played %v, want to shed the 8", got)
	}
}

func TestRulesNeverBidsTheForbiddenNumber(t *testing.T) {
	hands := [][]domain.Card{
		{ace(0), card(domain.Spades, 13), card(domain.Hearts, 2)},
		{card(domain.Clubs, 2), card(domain.Hearts, 3), joker(0)},
		{ace(0), ace(1), ace(2)},
	}
	for _, hand := range hands {
		for forbidden := 0; forbidden <= 3; forbidden++ {
			v := View{
				Self:      "bot",
				Seats:     []string{"a", "c", "bot"},
				Hand:      hand,
				Round:     3,
				Trump:     suitPtr(domain.Spades),
				BidOrder:  []string{"a", "c", "bot"},
				Bids:      map[string]int{"a": 1, "c": 3 - 1 - forbidden},
				Won:       map[string]int{},
				Forbidden: &forbidden,
			}
			if got := (Rules{}).Bid(v); got == forbidden || got < 0 || got > 3 {
				t.Fatalf("hand %v, forbidden %d: bid %d", hand, forbidden, got)
			}
		}
	}
}

func TestKnowledgeSpotsVoidsButNotAceOrJokerDiscards(t *testing.T) {
	trick := domain.Trick{
		LeadSuit: suitPtr(domain.Hearts),
		Plays: []domain.TrickPlay{
			{PlayerID: "a", Card: card(domain.Hearts, 9)},
			{PlayerID: "c", Card: card(domain.Clubs, 2)},
			{PlayerID: "d", Card: joker(0)},
			{PlayerID: "e", Card: ace(0)},
		},
	}
	v := View{Self: "bot", Seats: []string{"a", "c", "d", "e", "bot"}, Round: 3, History: []domain.Trick{trick}}
	k := know(v)
	if !k.voids["c"][domain.Hearts] {
		t.Fatalf("c discarded a club on a heart lead and should be known void in hearts")
	}
	if k.voids["d"][domain.Hearts] || k.voids["e"][domain.Hearts] {
		t.Fatalf("a joker or ace may be played while holding the lead suit, so it proves nothing")
	}
}
