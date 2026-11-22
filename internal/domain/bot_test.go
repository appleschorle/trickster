package domain

import "testing"

func card(suit Suit, rank int) Card {
	return Card{ID: string(suit) + "-" + string(rune('a'+rank)), Kind: Standard, Suit: suit, Rank: rank}
}

func TestBotCardFollowsSuit(t *testing.T) {
	hand := []Card{card(Hearts, 2), card(Clubs, 13), card(Hearts, 11)}
	trick := Trick{LeadSuit: ptr(Hearts), Plays: []TrickPlay{{PlayerID: "a", Card: card(Hearts, 7)}}}

	for _, wants := range []bool{true, false} {
		got := BotCard(hand, trick, nil, "bot", wants)
		if got.Suit != Hearts {
			t.Fatalf("wantsTricks=%v: played %v, must follow Hearts", wants, got)
		}
	}
}

func TestBotCardWinsCheaplyOrDucks(t *testing.T) {
	hand := []Card{card(Hearts, 2), card(Hearts, 9), card(Hearts, 12)}
	trick := Trick{LeadSuit: ptr(Hearts), Plays: []TrickPlay{{PlayerID: "a", Card: card(Hearts, 8)}}}

	if got := BotCard(hand, trick, nil, "bot", true); got.Rank != 9 {
		t.Fatalf("wanting tricks: played rank %d, want the cheapest winner 9", got.Rank)
	}
	if got := BotCard(hand, trick, nil, "bot", false); got.Rank != 2 {
		t.Fatalf("avoiding tricks: played rank %d, want the highest loser 2", got.Rank)
	}
}

func TestBotBidCountsStrongCards(t *testing.T) {
	hand := []Card{{ID: "Wizard-0", Kind: Wizard}, card(Spades, 12), card(Clubs, 3), card(Diamonds, 13)}
	if got := BotBid(hand, ptr(Spades)); got != 3 {
		t.Fatalf("bid %d, want 3 (wizard, high trump, ace)", got)
	}
	if got := BotBid([]Card{card(Clubs, 2)}, ptr(Spades)); got != 0 {
		t.Fatalf("bid %d on a weak hand, want 0", got)
	}
}

func TestBotTrumpPicksLongestSuit(t *testing.T) {
	hand := []Card{card(Clubs, 2), card(Clubs, 3), card(Spades, 13), {ID: "Wizard-0", Kind: Wizard}}
	if got := BotTrump(hand); got != Clubs {
		t.Fatalf("chose %s, want Clubs", got)
	}
}
