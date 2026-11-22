package domain

// LegalCardsToPlay: Wizards and Jesters are always legal to play;
// otherwise you must follow suit if you can.
func LegalCardsToPlay(hand []Card, leadSuit *Suit) []Card {
	if leadSuit == nil {
		return append([]Card{}, hand...)
	}

	var followingSuit, alwaysLegal []Card
	for _, card := range hand {
		switch {
		case card.Kind == Standard && card.Suit == *leadSuit:
			followingSuit = append(followingSuit, card)
		case card.Kind == Wizard || card.Kind == Jester:
			alwaysLegal = append(alwaysLegal, card)
		}
	}

	if len(followingSuit) > 0 {
		return append(followingSuit, alwaysLegal...)
	}
	return append([]Card{}, hand...)
}

func IsCardLegalToPlay(hand []Card, leadSuit *Suit, card Card) bool {
	for _, legal := range LegalCardsToPlay(hand, leadSuit) {
		if legal.ID == card.ID {
			return true
		}
	}
	return false
}
