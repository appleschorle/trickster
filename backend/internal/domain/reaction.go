package domain

type Reaction string

// Reactions are a fixed allow-list of ids, never free text, so a table can't
// be used to broadcast arbitrary messages to other players.
var Reactions = []Reaction{"clap", "phew", "cards", "fire", "wow", "thumbs"}

func IsReaction(id string) bool {
	for _, reaction := range Reactions {
		if string(reaction) == id {
			return true
		}
	}
	return false
}
