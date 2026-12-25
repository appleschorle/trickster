package domain

import (
	"errors"
	"slices"
)

func DetermineTrickWinner(trick Trick, trumpSuit *Suit) (string, error) {
	plays := trick.Plays
	if len(plays) == 0 {
		return "", errors.New("cannot determine a winner for an empty trick")
	}

	isKind := func(kind CardKind) func(TrickPlay) bool {
		return func(play TrickPlay) bool { return play.Card.Kind == kind }
	}
	if i := slices.IndexFunc(plays, isKind(Ace)); i >= 0 {
		return plays[i].PlayerID, nil
	}
	if !slices.ContainsFunc(plays, isKind(Standard)) {
		return plays[0].PlayerID, nil
	}

	var contenders, trumpPlays, leadSuitPlays []TrickPlay
	for _, play := range plays {
		if play.Card.Kind != Standard {
			continue
		}
		contenders = append(contenders, play)
		if trumpSuit != nil && play.Card.Suit == *trumpSuit {
			trumpPlays = append(trumpPlays, play)
		}
		if trick.LeadSuit != nil && play.Card.Suit == *trick.LeadSuit {
			leadSuitPlays = append(leadSuitPlays, play)
		}
	}

	pool := contenders
	if len(trumpPlays) > 0 {
		pool = trumpPlays
	} else if len(leadSuitPlays) > 0 {
		pool = leadSuitPlays
	}

	return slices.MaxFunc(pool, func(a, b TrickPlay) int { return a.Card.Rank - b.Card.Rank }).PlayerID, nil
}
