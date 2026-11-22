package domain

type Suit string

const (
	Hearts   Suit = "Hearts"
	Diamonds Suit = "Diamonds"
	Clubs    Suit = "Clubs"
	Spades   Suit = "Spades"
)

var Suits = []Suit{Hearts, Diamonds, Clubs, Spades}

type CardKind string

const (
	Standard CardKind = "Standard"
	Wizard   CardKind = "Wizard"
	Jester   CardKind = "Jester"
)

type Card struct {
	ID   string
	Kind CardKind
	Suit Suit
	Rank int
}
