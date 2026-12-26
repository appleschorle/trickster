package domain

import (
	"fmt"
	"slices"
	"testing"
)

func std(suit Suit, rank int) Card {
	return Card{ID: fmt.Sprintf("%s-%d", suit, rank), Kind: Standard, Suit: suit, Rank: rank}
}

var (
	ace   = Card{ID: "Ace-0", Kind: Ace}
	joker = Card{ID: "Joker-0", Kind: Joker}
)

func ids(cards []Card) []string {
	out := make([]string, len(cards))
	for i, card := range cards {
		out[i] = card.ID
	}
	return out
}

func TestCreateDeck(t *testing.T) {
	deck := CreateDeck()
	if len(deck) != DeckSize || DeckSize != 60 {
		t.Fatalf("deck has %d cards, DeckSize %d, want 60", len(deck), DeckSize)
	}
	seen := map[string]bool{}
	for _, card := range deck {
		if seen[card.ID] {
			t.Fatalf("duplicate card %s", card.ID)
		}
		seen[card.ID] = true
	}
}

func TestShuffleKeepsCardsAndInput(t *testing.T) {
	deck := CreateDeck()
	shuffled := Shuffle(deck)
	if !slices.Equal(ids(deck), ids(CreateDeck())) {
		t.Fatal("Shuffle mutated its input")
	}
	got, want := ids(shuffled), ids(deck)
	slices.Sort(got)
	slices.Sort(want)
	if !slices.Equal(got, want) {
		t.Fatal("Shuffle changed the set of cards")
	}
}

func TestCalculateRoundScore(t *testing.T) {
	cases := []struct{ bid, won, want int }{
		{0, 0, 20},
		{3, 3, 50},
		{2, 4, -20},
		{4, 1, -30},
	}
	for _, c := range cases {
		if got := CalculateRoundScore(c.bid, c.won); got != c.want {
			t.Errorf("CalculateRoundScore(%d, %d) = %d, want %d", c.bid, c.won, got, c.want)
		}
	}
}

func TestLegalCardsToPlay(t *testing.T) {
	h5, h9, c2 := std(Hearts, 5), std(Hearts, 9), std(Clubs, 2)
	hand := []Card{h5, c2, ace, joker, h9}

	cases := []struct {
		name string
		lead *Suit
		want []Card
	}{
		{"no lead allows anything", nil, hand},
		{"must follow suit, specials always legal", new(Hearts), []Card{h5, h9, ace, joker}},
		{"void in lead allows anything", new(Spades), hand},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := LegalCardsToPlay(hand, c.lead); !slices.Equal(ids(got), ids(c.want)) {
				t.Fatalf("got %v, want %v", ids(got), ids(c.want))
			}
		})
	}
	if IsCardLegalToPlay(hand, new(Hearts), c2) {
		t.Fatal("off-suit card is legal while holding the lead suit")
	}
	if !IsCardLegalToPlay(hand, new(Hearts), joker) {
		t.Fatal("joker should always be legal")
	}
}

func TestRemoveCardLeavesInputIntact(t *testing.T) {
	hand := []Card{std(Hearts, 5), ace, joker}
	got := RemoveCard(hand, ace.ID)
	if !slices.Equal(ids(got), []string{"Hearts-5", "Joker-0"}) {
		t.Fatalf("got %v", ids(got))
	}
	if !slices.Equal(ids(hand), []string{"Hearts-5", "Ace-0", "Joker-0"}) {
		t.Fatalf("input changed to %v", ids(hand))
	}
}

func TestRotate(t *testing.T) {
	if got := Rotate([]string{"a", "b", "c", "d"}, 2); !slices.Equal(got, []string{"c", "d", "a", "b"}) {
		t.Fatalf("got %v", got)
	}
	if got := Rotate([]string{"a", "b"}, 0); !slices.Equal(got, []string{"a", "b"}) {
		t.Fatalf("got %v", got)
	}
}

func TestDetermineTrickWinner(t *testing.T) {
	trick := func(cards ...Card) Trick {
		plays := make([]TrickPlay, len(cards))
		for i, card := range cards {
			plays[i] = TrickPlay{PlayerID: string(rune('a' + i)), Card: card}
		}
		return Trick{LeadSuit: LeadSuitOf(plays), Plays: plays}
	}
	cases := []struct {
		name  string
		trick Trick
		trump *Suit
		want  string
	}{
		{"highest of lead suit", trick(std(Hearts, 5), std(Hearts, 9), std(Clubs, 13)), nil, "b"},
		{"trump beats lead suit", trick(std(Hearts, 13), std(Clubs, 2)), new(Clubs), "b"},
		{"highest trump wins", trick(std(Clubs, 4), std(Hearts, 2), std(Clubs, 11)), new(Clubs), "c"},
		{"first ace wins", trick(std(Clubs, 13), ace, ace), new(Clubs), "b"},
		{"joker never wins", trick(joker, std(Spades, 2)), nil, "b"},
		{"all jokers: first player wins", trick(joker, joker, joker), nil, "a"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := DetermineTrickWinner(c.trick, c.trump)
			if err != nil || got != c.want {
				t.Fatalf("got %q, %v, want %q", got, err, c.want)
			}
		})
	}
	if _, err := DetermineTrickWinner(EmptyTrick(), nil); err == nil {
		t.Fatal("empty trick should be an error")
	}
}

func TestDealRound(t *testing.T) {
	deck := CreateDeck()
	players := []Player{{ID: "a"}, {ID: "b"}, {ID: "c"}}

	dealt := DealRound(deck, players, 2)
	if !slices.Equal(ids(dealt.Hands["b"]), ids(deck[2:4])) {
		t.Fatalf("b got %v", ids(dealt.Hands["b"]))
	}
	if dealt.FlippedCard == nil || dealt.FlippedCard.ID != deck[6].ID {
		t.Fatalf("flipped %v, want %s", dealt.FlippedCard, deck[6].ID)
	}
	if len(dealt.RemainingDeck) != len(deck)-7 {
		t.Fatalf("remaining %d", len(dealt.RemainingDeck))
	}

	last := DealRound(deck, players, MaxRounds(len(players)))
	if last.FlippedCard != nil || len(last.RemainingDeck) != 0 {
		t.Fatal("dealing the whole deck should flip no trump card")
	}
}

func TestResolveTrumpFromFlip(t *testing.T) {
	cases := []struct {
		flipped *Card
		want    TrumpResolution
	}{
		{nil, TrumpResolution{Type: TrumpNone}},
		{&joker, TrumpResolution{Type: TrumpNone}},
		{&ace, TrumpResolution{Type: TrumpDealerChoice}},
		{new(std(Spades, 3)), TrumpResolution{Type: TrumpFixed, Suit: Spades}},
	}
	for _, c := range cases {
		if got := ResolveTrumpFromFlip(c.flipped); got != c.want {
			t.Errorf("ResolveTrumpFromFlip(%v) = %v, want %v", c.flipped, got, c.want)
		}
	}
}

func TestIsReaction(t *testing.T) {
	if !IsReaction("clap") || !IsReaction("hurry") || !IsReaction("yellow") || IsReaction("thumbs") || IsReaction("<script>") {
		t.Fatal("IsReaction must accept only the allow-list")
	}
}
