package domain

import "slices"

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
		case Ace:
			return nil
		case Standard:
			suit := play.Card.Suit
			return &suit
		}
	}
	return nil
}

func (t Trick) With(playerID string, card Card) Trick {
	plays := append(slices.Clone(t.Plays), TrickPlay{PlayerID: playerID, Card: card})
	return Trick{LeadSuit: LeadSuitOf(plays), Plays: plays}
}
