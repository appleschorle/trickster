package application

import (
	"fmt"
	"math/rand/v2"
)

var botNames = []string{
	"Sir Bluffs-a-Lot",
	"Trumpelstiltskin",
	"Captain Overbid",
	"Lady Lowball",
	"The Great Trickini",
	"Count Cardula",
	"Duke of Diamonds",
	"Professor Shuffle",
	"Joker McJokeface",
	"Ace Up-the-Sleeve",
	"Baron von Bidwell",
	"Madame Misdeal",
	"The Heartbreaker",
	"Lord Followsuit",
	"Sly Stacks",
	"Deal-o-Matic 3000",
	"Grandma Gambit",
	"Tricky Ricky",
	"Zero Bid Zoe",
	"Ruff Ruffington",
}

func randomBotName(taken map[string]bool) string {
	var free []string
	for _, name := range botNames {
		if !taken[name] {
			free = append(free, name)
		}
	}
	if len(free) > 0 {
		return free[rand.IntN(len(free))]
	}
	for n := 1; ; n++ {
		if name := fmt.Sprintf("Bot %d", n); !taken[name] {
			return name
		}
	}
}
