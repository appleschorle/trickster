package bot

import (
	"math"

	"trickster-backend/internal/domain"
)

type Basic struct{}

func (Basic) ChooseTrump(v View) domain.Suit {
	best, bestScore := domain.Suits[0], -1
	for _, suit := range domain.Suits {
		score := 0
		for _, card := range v.Hand {
			if card.Kind == domain.Standard && card.Suit == suit {
				score += 20 + card.Rank
			}
		}
		if score > bestScore {
			best, bestScore = suit, score
		}
	}
	return best
}

func (Basic) Bid(v View) int {
	expected := 0.0
	for _, card := range v.Hand {
		switch {
		case card.Kind == domain.Ace:
			expected += 1
		case card.Kind != domain.Standard:
		case v.Trump != nil && card.Suit == *v.Trump && card.Rank >= 10:
			expected += 1
		case v.Trump != nil && card.Suit == *v.Trump && card.Rank >= 6:
			expected += 0.5
		case card.Rank == 13:
			expected += 0.6
		case card.Rank == 12:
			expected += 0.3
		}
	}
	bid := min(int(math.Round(expected)), len(v.Hand))
	if v.Forbidden != nil {
		bid = domain.AvoidBid(bid, *v.Forbidden, v.Round)
	}
	return bid
}

func (Basic) Play(v View) domain.Card {
	legal := domain.LegalCardsToPlay(v.Hand, v.Trick.LeadSuit)
	bid, hasBid := v.Bids[v.Self]
	wantsTricks := hasBid && v.Won[v.Self] < bid

	if len(v.Trick.Plays) == 0 {
		if wantsTricks {
			return strongest(legal, v.Trump)
		}
		return weakest(legal, v.Trump)
	}

	var winning, losing []domain.Card
	for _, card := range legal {
		if winsNow(v.Trick, v.Trump, v.Self, card) {
			winning = append(winning, card)
		} else {
			losing = append(losing, card)
		}
	}

	switch {
	case wantsTricks && len(winning) > 0:
		return weakest(winning, v.Trump)
	case wantsTricks:
		return weakest(losing, v.Trump)
	case len(losing) > 0:
		return strongest(losing, v.Trump)
	default:
		return weakest(winning, v.Trump)
	}
}

func winsNow(trick domain.Trick, trump *domain.Suit, playerID string, card domain.Card) bool {
	plays := append(append(make([]domain.TrickPlay, 0, len(trick.Plays)+1), trick.Plays...), domain.TrickPlay{PlayerID: playerID, Card: card})
	winner, _ := domain.DetermineTrickWinner(domain.Trick{LeadSuit: domain.LeadSuitOf(plays), Plays: plays}, trump)
	return winner == playerID
}

func strength(card domain.Card, trump *domain.Suit) int {
	switch card.Kind {
	case domain.Joker:
		return 0
	case domain.Ace:
		return 100
	}
	if trump != nil && card.Suit == *trump {
		return card.Rank + 20
	}
	return card.Rank
}

func weakest(cards []domain.Card, trump *domain.Suit) domain.Card {
	best := cards[0]
	for _, card := range cards[1:] {
		if strength(card, trump) < strength(best, trump) {
			best = card
		}
	}
	return best
}

func strongest(cards []domain.Card, trump *domain.Suit) domain.Card {
	best := cards[0]
	for _, card := range cards[1:] {
		if strength(card, trump) > strength(best, trump) {
			best = card
		}
	}
	return best
}
