package bot

import (
	"fmt"
	"hash/fnv"
	"math/rand"

	"trickster-backend/internal/domain"
)

const (
	roundJitter    = 0.2
	riskScale      = 0.3
	overtrickBonus = 3.0
)

// Personality is how bold a bot feels this round, from -1 (cautious) to 1
// (aggressive).
type Personality struct {
	Boldness float64
}

// personalityFor is a pure function of its inputs: the game trait depends on
// seed and player only, so it stays fixed across rounds, and the round only
// adds jitter around it.
func personalityFor(seed int64, playerID string, round int) Personality {
	trait := seededRand(seed, playerID).Float64()*2 - 1
	jitter := (seededRand(seed, playerID, round).Float64()*2 - 1) * roundJitter
	return Personality{Boldness: max(-1, min(1, trait+jitter))}
}

func seededRand(parts ...any) *rand.Rand {
	h := fnv.New64a()
	fmt.Fprint(h, parts...)
	return rand.New(rand.NewSource(int64(h.Sum64())))
}

// utility is the round score tilted by boldness: bold bots value hitting the
// bid more, mind a miss less and tolerate overtricks; cautious bots the
// opposite.
func (p Personality) utility(bid, tricks int) float64 {
	score := float64(domain.CalculateRoundScore(bid, tricks))
	if tricks == bid {
		return score * (1 + riskScale*p.Boldness)
	}
	return score*(1-riskScale*p.Boldness) + overtrickBonus*p.Boldness*float64(max(0, tricks-bid))
}
