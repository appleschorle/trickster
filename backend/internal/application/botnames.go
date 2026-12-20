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
	"Count Cardula",
	"Duke of Diamonds",
	"Joker McJokeface",
	"Baron von Bidwell",
	"Madame Misdeal",
	"Lord Followsuit",
	"Sly Stacks",
	"Grandma Gambit",
	"Tricky Ricky",
	"Zero Bid Zoe",
	"Ruff Ruffington",
	"Bluffalo Bill",
	"Queen of Cheats",
	"Big Bluffowski",
	"Bidney Spears",
	"Obi-Wan Canobi",
	"Clint Eastwood",
	"Cardi B",
	"Miss Direction",
	"Randy Random",
	"Betty Bluff",
	"Al Capone Bid",
	"Risky Ricky",
	"Betty Boop",
	"Bluff Daddy",
	"Dealt With It",
	"King Me Maybe",
	"Lady Luckless",
	"Bid Zeppelin",
	"Chewbidcca",
	"The Bluff Knight",
	"General Misplay",
	"Ace Ventura",
	"Deckard Cain",
	"Shufflepuff",
	"Bluffin' Muffin",
	"Cardiovascular",
	"Never Tell Terry",
	"Risky Biscuits",
	"Uncle Deal",
	"Wildcard Willy",
	"Mad Bidder",
	"Devious Dave",
	"Chaos Carl",
	"Captain Cardsharp",
	"Two-Faced Terry",
	"Shenanigan Stan",
	"Bluffin' Susan",
	"Mr. Dealbreaker",
	"Jackpot Jenkins",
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
