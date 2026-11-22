package domain

type DealResult struct {
	Hands         map[string][]Card
	RemainingDeck []Card
	FlippedCard   *Card
}

func DealRound(deck []Card, players []Player, roundNumber int) DealResult {
	hands := make(map[string][]Card, len(players))
	cursor := 0

	for _, player := range players {
		hands[player.ID] = append([]Card{}, deck[cursor:cursor+roundNumber]...)
		cursor += roundNumber
	}

	if cursor >= len(deck) {
		return DealResult{Hands: hands, RemainingDeck: []Card{}, FlippedCard: nil}
	}

	flipped := deck[cursor]
	return DealResult{
		Hands:         hands,
		RemainingDeck: append([]Card{}, deck[cursor+1:]...),
		FlippedCard:   &flipped,
	}
}
