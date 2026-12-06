package domain

const (
	MinPlayers = 3
	MaxPlayers = 6
)

func MaxRounds(numPlayers int) int {
	return DeckSize / numPlayers
}
