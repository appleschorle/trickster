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
