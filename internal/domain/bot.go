package domain

import "math"

func BotBid(hand []Card, trump *Suit) int {
	expected := 0.0
	for _, card := range hand {
		switch {
		case card.Kind == Wizard:
			expected += 1
		case card.Kind != Standard:
		case trump != nil && card.Suit == *trump && card.Rank >= 10:
			expected += 1
		case trump != nil && card.Suit == *trump && card.Rank >= 6:
			expected += 0.5
		case card.Rank == 13:
			expected += 0.6
		case card.Rank == 12:
			expected += 0.3
		}
	}
	return min(int(math.Round(expected)), len(hand))
}

func BotTrump(hand []Card) Suit {
	best, bestScore := Suits[0], -1
	for _, suit := range Suits {
		score := 0
		for _, card := range hand {
			if card.Kind == Standard && card.Suit == suit {
				score += 20 + card.Rank
			}
		}
		if score > bestScore {
			best, bestScore = suit, score
		}
	}
	return best
}

func BotCard(hand []Card, trick Trick, trump *Suit, playerID string, wantsTricks bool) Card {
	legal := LegalCardsToPlay(hand, trick.LeadSuit)

	if len(trick.Plays) == 0 {
		if wantsTricks {
			return strongest(legal, trump)
		}
		return weakest(legal, trump)
	}

	var winning, losing []Card
	for _, card := range legal {
		plays := append(append([]TrickPlay{}, trick.Plays...), TrickPlay{PlayerID: playerID, Card: card})
		winner, _ := DetermineTrickWinner(Trick{LeadSuit: LeadSuitOf(plays), Plays: plays}, trump)
		if winner == playerID {
			winning = append(winning, card)
		} else {
			losing = append(losing, card)
		}
	}

	switch {
	case wantsTricks && len(winning) > 0:
		return weakest(winning, trump)
	case wantsTricks:
		return weakest(losing, trump)
	case len(losing) > 0:
		return strongest(losing, trump)
	default:
		return weakest(winning, trump)
	}
}

func strength(card Card, trump *Suit) int {
	switch card.Kind {
	case Jester:
		return 0
	case Wizard:
		return 100
	}
	if trump != nil && card.Suit == *trump {
		return card.Rank + 20
	}
	return card.Rank
}

func weakest(cards []Card, trump *Suit) Card {
	best := cards[0]
	for _, card := range cards[1:] {
		if strength(card, trump) < strength(best, trump) {
			best = card
		}
	}
	return best
}

func strongest(cards []Card, trump *Suit) Card {
	best := cards[0]
	for _, card := range cards[1:] {
		if strength(card, trump) > strength(best, trump) {
			best = card
		}
	}
	return best
}
