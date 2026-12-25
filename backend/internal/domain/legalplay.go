package domain

import "slices"

func LegalCardsToPlay(hand []Card, leadSuit *Suit) []Card {
	if leadSuit == nil {
		return slices.Clone(hand)
	}

	var followingSuit, alwaysLegal []Card
	for _, card := range hand {
		switch {
		case card.Kind == Standard && card.Suit == *leadSuit:
			followingSuit = append(followingSuit, card)
		case card.Kind == Ace || card.Kind == Joker:
			alwaysLegal = append(alwaysLegal, card)
		}
	}

	if len(followingSuit) > 0 {
		return append(followingSuit, alwaysLegal...)
	}
	return slices.Clone(hand)
}

func IsCardLegalToPlay(hand []Card, leadSuit *Suit, card Card) bool {
	return slices.ContainsFunc(LegalCardsToPlay(hand, leadSuit), func(legal Card) bool { return legal.ID == card.ID })
}

func RemoveCard(hand []Card, cardID string) []Card {
	return slices.DeleteFunc(slices.Clone(hand), func(card Card) bool { return card.ID == cardID })
}

func LegalOrFirst(hand []Card, leadSuit *Suit, card Card) Card {
	if IsCardLegalToPlay(hand, leadSuit, card) {
		return card
	}
	return LegalCardsToPlay(hand, leadSuit)[0]
}
