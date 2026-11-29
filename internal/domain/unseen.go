package domain

type UnseenSpecials struct {
	Aces   int
	Jokers int
}

func CountUnseenSpecials(seen []Card) UnseenSpecials {
	unseen := UnseenSpecials{Aces: AcesPerDeck, Jokers: JokersPerDeck}
	for _, card := range seen {
		switch card.Kind {
		case Ace:
			unseen.Aces--
		case Joker:
			unseen.Jokers--
		}
	}
	return unseen
}
