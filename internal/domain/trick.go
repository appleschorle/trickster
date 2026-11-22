package domain

type TrickPlay struct {
	PlayerID string
	Card     Card
}

type Trick struct {
	LeadSuit *Suit
	Plays    []TrickPlay
}

func EmptyTrick() Trick {
	return Trick{LeadSuit: nil, Plays: []TrickPlay{}}
}

func LeadSuitOf(plays []TrickPlay) *Suit {
	for _, play := range plays {
		switch play.Card.Kind {
		case Wizard:
			return nil
		case Standard:
			suit := play.Card.Suit
			return &suit
		}
	}
	return nil
}
