package domain

type TrumpResolutionType string

const (
	TrumpNone         TrumpResolutionType = "None"
	TrumpFixed        TrumpResolutionType = "Fixed"
	TrumpDealerChoice TrumpResolutionType = "DealerChoice"
)

type TrumpResolution struct {
	Type TrumpResolutionType
	Suit Suit // only meaningful when Type == TrumpFixed
}

// ResolveTrumpFromFlip: after dealing, the next card in the deck is flipped
// to determine trump. A Wizard hands the choice to the dealer; a Jester (or
// an exhausted deck on the final round) means the round is played with no
// trump.
func ResolveTrumpFromFlip(flipped *Card) TrumpResolution {
	if flipped == nil {
		return TrumpResolution{Type: TrumpNone}
	}
	if flipped.Kind == Jester {
		return TrumpResolution{Type: TrumpNone}
	}
	if flipped.Kind == Wizard {
		return TrumpResolution{Type: TrumpDealerChoice}
	}
	return TrumpResolution{Type: TrumpFixed, Suit: flipped.Suit}
}
