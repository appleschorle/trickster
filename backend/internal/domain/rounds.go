package domain

const (
	MinPlayers = 3
	MaxPlayers = 6
)

func MaxRounds(numPlayers int) int {
	return DeckSize / numPlayers
}

func Rotate[T any](items []T, start int) []T {
	return append(append(make([]T, 0, len(items)), items[start:]...), items[:start]...)
}
