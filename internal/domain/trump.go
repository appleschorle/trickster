package domain

type TrumpResolutionType string

const (
	TrumpNone         TrumpResolutionType = "None"
	TrumpFixed        TrumpResolutionType = "Fixed"
	TrumpDealerChoice TrumpResolutionType = "DealerChoice"
)

type TrumpResolution struct {
	Type TrumpResolutionType
	Suit Suit
}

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
