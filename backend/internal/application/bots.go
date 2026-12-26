package application

import "trickster-backend/internal/bot"

func simStrategy(seed int64) func() bot.Strategy {
	return func() bot.Strategy { return bot.NewBot(bot.DefaultSamples, seed) }
}
