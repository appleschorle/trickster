package domain

import (
	"fmt"
	"math/rand"
)

const (
	CardsPerSuit  = 13
	AcesPerDeck   = 4
	JokersPerDeck = 4
)

var DeckSize = len(Suits)*CardsPerSuit + AcesPerDeck + JokersPerDeck

func CreateDeck() []Card {
	cards := make([]Card, 0, DeckSize)

	for _, suit := range Suits {
		for rank := 1; rank <= CardsPerSuit; rank++ {
			cards = append(cards, Card{ID: fmt.Sprintf("%s-%d", suit, rank), Kind: Standard, Suit: suit, Rank: rank})
		}
	}

	for i := 0; i < AcesPerDeck; i++ {
		cards = append(cards, Card{ID: fmt.Sprintf("Ace-%d", i), Kind: Ace})
	}

	for i := 0; i < JokersPerDeck; i++ {
		cards = append(cards, Card{ID: fmt.Sprintf("Joker-%d", i), Kind: Joker})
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
