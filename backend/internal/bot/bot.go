package bot

import (
	"fmt"
	"hash/fnv"
	"math/rand"
	"slices"

	"trickster-backend/internal/domain"
)

const DefaultSamples = 24

const bidWindow = 2

// Bot decides by simulating the rest of the round over plausible opponent
// hands. It holds no mutable state, so one value may serve many seats and
// goroutines.
type Bot struct {
	Samples int
	Seed    int64
}

func NewBot(samples int, seed int64) Bot {
	return Bot{Samples: samples, Seed: seed}
}

func (b Bot) ChooseTrump(v View) domain.Suit {
	return Basic{}.ChooseTrump(v)
}

func (b Bot) Bid(v View) int {
	candidates := candidateBids(v)
	if len(candidates) == 1 {
		return candidates[0]
	}
	self := seatOf(v, v.Self)
	deals := sampleDeals(b.rng(v), v, know(v), b.Samples)
	values := expectedValues(candidates, deals, func(bid int, d deal) float64 {
		start := newRollout(v, d, seatOf(v, v.BidOrder[0])).withBid(self, bid)
		tricks := withPendingBids(start, v, bid).tricksWon()[self]
		return float64(domain.CalculateRoundScore(bid, tricks))
	})
	return candidates[bestIndex(values, slices.Index(candidates, quickBid(v.Hand, v.Trump, v.Round, v.Forbidden)))]
}

func (b Bot) Play(v View) domain.Card {
	k := know(v)
	candidates := distinct(domain.LegalCardsToPlay(v.Hand, v.Trick.LeadSuit), k)
	if len(candidates) == 1 {
		return candidates[0]
	}
	self := seatOf(v, v.Self)
	bid := v.Bids[v.Self]
	deals := sampleDeals(b.rng(v), v, k, b.Samples)
	values := expectedValues(candidates, deals, func(c domain.Card, d deal) float64 {
		tricks := newRollout(v, d, self).afterPlay(self, c).tricksWon()[self]
		return float64(domain.CalculateRoundScore(bid, tricks))
	})
	preferred := Basic{}.Play(v)
	return candidates[bestIndex(values, slices.IndexFunc(candidates, func(c domain.Card) bool { return c.ID == preferred.ID }))]
}

// rng depends only on the view, so the same position always gets the same
// samples and the bot needs no state between moves.
func (b Bot) rng(v View) *rand.Rand {
	h := fnv.New64a()
	fmt.Fprint(h, b.Seed, v.Self, v.Round, len(v.Bids), len(v.History), len(v.Trick.Plays))
	return rand.New(rand.NewSource(int64(h.Sum64())))
}

func candidateBids(v View) []int {
	guess := quickBid(v.Hand, v.Trump, v.Round, v.Forbidden)
	var candidates []int
	for bid := max(0, guess-bidWindow); bid <= min(v.Round, guess+bidWindow); bid++ {
		if v.Forbidden == nil || bid != *v.Forbidden {
			candidates = append(candidates, bid)
		}
	}
	return candidates
}

func withPendingBids(r rollout, v View, selfBid int) rollout {
	pending := v.BidOrder[len(v.Bids)+1:]
	total := selfBid
	for _, other := range v.Bids {
		total += other
	}
	for i, id := range pending {
		var forbidden *int
		if v.NoMatchingBids && i == len(pending)-1 {
			if f, ok := domain.ForbiddenLastBid(v.Round, total); ok {
				forbidden = &f
			}
		}
		seat := seatOf(v, id)
		bid := quickBid(r.hands[seat][:r.size[seat]], v.Trump, v.Round, forbidden)
		r = r.withBid(seat, bid)
		total += bid
	}
	return r
}

func expectedValues[T any](candidates []T, deals []deal, value func(T, deal) float64) []float64 {
	totals := make([]float64, len(candidates))
	for i, c := range candidates {
		for _, d := range deals {
			totals[i] += value(c, d)
		}
		totals[i] /= float64(len(deals))
	}
	return totals
}

func bestIndex(values []float64, preferred int) int {
	best := max(preferred, 0)
	for i, value := range values {
		if value > values[best] {
			best = i
		}
	}
	return best
}
