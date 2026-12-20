package bot

import "trickster-backend/internal/domain"

// View is everything a seated player can legitimately know. Strategies must
// decide from it alone; it never carries other players' hands.
type View struct {
	Self      string
	Seats     []string
	Hand      []domain.Card
	Round     int
	Trump     *domain.Suit
	TrumpCard *domain.Card
	BidOrder  []string
	Bids      map[string]int
	Won       map[string]int
	Trick     domain.Trick
	History   []domain.Trick
	Forbidden *int

	NoMatchingBids bool
}

type Strategy interface {
	ChooseTrump(v View) domain.Suit
	Bid(v View) int
	Play(v View) domain.Card
}

func (v View) handSize(playerID string) int {
	played := 0
	for _, trick := range v.History {
		for _, play := range trick.Plays {
			if play.PlayerID == playerID {
				played++
			}
		}
	}
	for _, play := range v.Trick.Plays {
		if play.PlayerID == playerID {
			played++
		}
	}
	return v.Round - played
}
