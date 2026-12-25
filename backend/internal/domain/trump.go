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
	switch {
	case flipped == nil || flipped.Kind == Joker:
		return TrumpResolution{Type: TrumpNone}
	case flipped.Kind == Ace:
		return TrumpResolution{Type: TrumpDealerChoice}
	}
	return TrumpResolution{Type: TrumpFixed, Suit: flipped.Suit}
}
