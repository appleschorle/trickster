package domain

import (
	"fmt"
	"math/rand"
)

const (
	CardsPerSuit   = 13
	WizardsPerDeck = 4
	JestersPerDeck = 4
)

var DeckSize = len(Suits)*CardsPerSuit + WizardsPerDeck + JestersPerDeck

func CreateDeck() []Card {
	cards := make([]Card, 0, DeckSize)

	for _, suit := range Suits {
		for rank := 1; rank <= CardsPerSuit; rank++ {
			cards = append(cards, Card{ID: fmt.Sprintf("%s-%d", suit, rank), Kind: Standard, Suit: suit, Rank: rank})
		}
	}

	for i := 0; i < WizardsPerDeck; i++ {
		cards = append(cards, Card{ID: fmt.Sprintf("Wizard-%d", i), Kind: Wizard})
	}

	for i := 0; i < JestersPerDeck; i++ {
		cards = append(cards, Card{ID: fmt.Sprintf("Jester-%d", i), Kind: Jester})
	}

	return cards
}

func Shuffle(cards []Card) []Card {
	result := make([]Card, len(cards))
	copy(result, cards)
	for i := len(result) - 1; i > 0; i-- {
		j := rand.Intn(i + 1)
		result[i], result[j] = result[j], result[i]
	}
	return result
}
