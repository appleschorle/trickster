package domain

import (
	"errors"
	"slices"
)

func MoveSeat(players []Player, playerID string, toIndex int) ([]Player, error) {
	from := slices.IndexFunc(players, func(player Player) bool { return player.ID == playerID })
	if from == -1 {
		return nil, errors.New("no such player at this table")
	}
	if toIndex < 0 || toIndex >= len(players) {
		return nil, errors.New("seat is out of range")
	}

	moved := slices.Delete(slices.Clone(players), from, from+1)
	return slices.Insert(moved, toIndex, players[from]), nil
}

func ShuffleSeats(players []Player) []Player {
	if len(players) < 2 {
		return slices.Clone(players)
	}
	for {
		shuffled := Shuffle(players)
		if !slices.Equal(shuffled, players) {
			return shuffled
		}
	}
}
