package application

import "trickster-backend/internal/bot"

func (g *Game) botStrategyLocked() bot.Strategy {
	return bot.NewSim(bot.DefaultSamples, g.clock.Now().UnixNano())
}
