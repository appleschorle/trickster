package domain

import "slices"

type Reaction string

// Reactions are a fixed allow-list of ids, never free text, so a table can't
// be used to broadcast arbitrary messages to other players.
var Reactions = []Reaction{"clap", "phew", "cards", "fire", "wow", "hurry", "yellow"}

func IsReaction(id string) bool {
	return slices.Contains(Reactions, Reaction(id))
}
