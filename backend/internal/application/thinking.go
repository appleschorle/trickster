package application

import "time"

type ThinkingTime struct {
	PlayerID string
	Total    time.Duration
	Moves    int
}

type thinkingClock struct {
	spent   map[string]time.Duration
	moves   map[string]int
	running string
	since   time.Time
}

func newThinkingClock() thinkingClock {
	return thinkingClock{spent: map[string]time.Duration{}, moves: map[string]int{}}
}

// Runs on every state change: pauses have no turn player, so they never count.
func (g *Game) syncThinkingLocked() {
	now := g.clock.Now()
	if g.thinking.running != "" {
		g.thinking.spent[g.thinking.running] += now.Sub(g.thinking.since)
	}
	g.thinking.running = ""
	if actor := g.currentTurnPlayerIDLocked(); actor != nil && g.connected[*actor] {
		g.thinking.running, g.thinking.since = *actor, now
	}
}

func (g *Game) thinkingTimesLocked() []ThinkingTime {
	if g.phase != PhaseFinished {
		return nil
	}
	var times []ThinkingTime
	for _, id := range g.humanIDsLocked() {
		times = append(times, ThinkingTime{PlayerID: id, Total: g.thinking.spent[id], Moves: g.thinking.moves[id]})
	}
	return times
}
