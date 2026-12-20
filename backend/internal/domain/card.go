package domain

import "slices"

type Suit string

const (
	Hearts   Suit = "Hearts"
	Diamonds Suit = "Diamonds"
	Clubs    Suit = "Clubs"
	Spades   Suit = "Spades"
)

var Suits = []Suit{Hearts, Diamonds, Clubs, Spades}

func (s Suit) Valid() bool {
	return slices.Contains(Suits, s)
}

type CardKind string

const (
	Standard CardKind = "Standard"
	Ace      CardKind = "Ace"
	Joker    CardKind = "Joker"
)

type Card struct {
	ID   string
	Kind CardKind
	Suit Suit
	Rank int
}
