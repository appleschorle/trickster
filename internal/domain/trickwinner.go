package domain

import "errors"

// DetermineTrickWinner: the first Wizard played wins outright; Jesters can
// never win unless every card in the trick is a Jester, in which case the
// lead player takes it. Otherwise the highest trump card wins, or the
// highest card of the led suit if no trump was played.
func DetermineTrickWinner(trick Trick, trumpSuit *Suit) (string, error) {
	plays := trick.Plays
	if len(plays) == 0 {
		return "", errors.New("cannot determine a winner for an empty trick")
	}

	for _, play := range plays {
		if play.Card.Kind == Wizard {
			return play.PlayerID, nil
		}
	}

	allJesters := true
	for _, play := range plays {
		if play.Card.Kind != Jester {
			allJesters = false
			break
		}
	}
	if allJesters {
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

	return highestRank(pool).PlayerID, nil
}

func highestRank(plays []TrickPlay) TrickPlay {
	best := plays[0]
	for _, play := range plays[1:] {
		bestRank := 0
		if best.Card.Kind == Standard {
			bestRank = best.Card.Rank
		}
		playRank := 0
		if play.Card.Kind == Standard {
			playRank = play.Card.Rank
		}
		if playRank > bestRank {
			best = play
		}
	}
	return best
}
