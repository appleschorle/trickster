package bot

import (
	"math"

	"trickster-backend/internal/domain"
)

func quickBid(hand []domain.Card, trump *domain.Suit, size int, forbidden *int) int {
	expected := 0.0
	for _, c := range hand {
		expected += countValue(c, trump)
	}
	bid := min(int(math.Round(expected)), size)
	if forbidden != nil {
		bid = domain.AvoidBid(bid, *forbidden, size)
	}
	return bid
}

func countValue(c domain.Card, trump *domain.Suit) float64 {
	switch {
	case c.Kind == domain.Ace:
		return 0.95
	case c.Kind != domain.Standard:
		return 0
	case trump != nil && c.Suit == *trump && c.Rank >= 10:
		return 0.9
	case trump != nil && c.Suit == *trump && c.Rank >= 6:
		return 0.5
	case trump != nil && c.Suit == *trump:
		return 0.2
	case c.Rank == 13:
		return 0.6
	case c.Rank == 12:
		return 0.3
	}
	return 0.03
}
