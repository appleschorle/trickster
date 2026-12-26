package application

import "trickster-backend/internal/bot"

func simStrategy(clock Clock) func() bot.Strategy {
	return func() bot.Strategy { return bot.NewSim(bot.DefaultSamples, clock.Now().UnixNano()) }
}
