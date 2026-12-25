package bot

import (
	"fmt"
	"math/rand"
	"testing"

	"trickster-backend/internal/domain"
)

func card(suit domain.Suit, rank int) domain.Card {
	return domain.Card{ID: fmt.Sprintf("%s-%d", suit, rank), Kind: domain.Standard, Suit: suit, Rank: rank}
}

func ace(n int) domain.Card   { return domain.Card{ID: fmt.Sprintf("Ace-%d", n), Kind: domain.Ace} }
func joker(n int) domain.Card { return domain.Card{ID: fmt.Sprintf("Joker-%d", n), Kind: domain.Joker} }

func newRand(seed int64) *rand.Rand { return rand.New(rand.NewSource(seed)) }

func suitPtr(s domain.Suit) *domain.Suit { return &s }

func playView(hand []domain.Card, trick domain.Trick, trump *domain.Suit, bid, won int) View {
	seats := []string{"a", "bot", "c"}
	return View{
		Self:     "bot",
		Seats:    seats,
		Hand:     hand,
		Round:    len(hand),
		Trump:    trump,
		BidOrder: seats,
		Bids:     map[string]int{"a": 0, "bot": bid, "c": 0},
		Won:      map[string]int{"a": 0, "bot": won, "c": 0},
		Trick:    trick,
	}
}

func led(by string, c domain.Card) domain.Trick {
	plays := []domain.TrickPlay{{PlayerID: by, Card: c}}
	return domain.Trick{LeadSuit: domain.LeadSuitOf(plays), Plays: plays}
}

func TestBasicFollowsSuit(t *testing.T) {
	hand := []domain.Card{card(domain.Hearts, 2), card(domain.Clubs, 13), card(domain.Hearts, 11)}
	trick := led("a", card(domain.Hearts, 7))

	for _, bid := range []int{0, 3} {
		got := Basic{}.Play(playView(hand, trick, nil, bid, 0))
		if got.Suit != domain.Hearts {
			t.Fatalf("bid %d: played %v, must follow Hearts", bid, got)
		}
	}
}

func TestBasicWinsCheaplyOrDucks(t *testing.T) {
	hand := []domain.Card{card(domain.Hearts, 2), card(domain.Hearts, 9), card(domain.Hearts, 12)}
	trick := led("a", card(domain.Hearts, 8))

	if got := (Basic{}).Play(playView(hand, trick, nil, 2, 0)); got.Rank != 9 {
		t.Fatalf("wanting tricks: played rank %d, want the cheapest winner 9", got.Rank)
	}
	if got := (Basic{}).Play(playView(hand, trick, nil, 0, 0)); got.Rank != 2 {
		t.Fatalf("avoiding tricks: played rank %d, want the highest loser 2", got.Rank)
	}
}

func TestBasicBidCountsStrongCards(t *testing.T) {
	hand := []domain.Card{ace(0), card(domain.Spades, 12), card(domain.Clubs, 3), card(domain.Diamonds, 13)}
	if got := (Basic{}).Bid(View{Hand: hand, Round: 4, Trump: suitPtr(domain.Spades)}); got != 3 {
		t.Fatalf("bid %d, want 3 (ace, high trump, king)", got)
	}
	if got := (Basic{}).Bid(View{Hand: []domain.Card{card(domain.Clubs, 2)}, Round: 1, Trump: suitPtr(domain.Spades)}); got != 0 {
		t.Fatalf("bid %d on a weak hand, want 0", got)
	}
}

func TestBasicTrumpPicksLongestSuit(t *testing.T) {
	hand := []domain.Card{card(domain.Clubs, 2), card(domain.Clubs, 3), card(domain.Spades, 13), ace(0)}
	if got := (Basic{}).ChooseTrump(View{Hand: hand}); got != domain.Clubs {
		t.Fatalf("chose %s, want Clubs", got)
	}
}

func TestPlayGameIsDeterministicAndScoresEveryRound(t *testing.T) {
	seats := []Seat{{"p0", Basic{}}, {"p1", Basic{}}, {"p2", Basic{}}, {"p3", Basic{}}}
	first := PlayGame(seats, true, newRand(7))
	second := PlayGame(seats, true, newRand(7))
	if fmt.Sprint(first) != fmt.Sprint(second) {
		t.Fatalf("same seed gave different games: %v vs %v", first, second)
	}
	if first.Rounds != domain.MaxRounds(4) {
		t.Fatalf("played %d rounds, want %d", first.Rounds, domain.MaxRounds(4))
	}
}
