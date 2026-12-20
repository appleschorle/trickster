package bot

import (
	"math/rand"
	"sort"

	"trickster-backend/internal/domain"
)

// Sim is not safe for concurrent use: it owns its random source.
type Sim struct {
	Samples int
	rng     *rand.Rand
}

const DefaultSamples = 24

func NewSim(samples int, seed int64) *Sim {
	return &Sim{Samples: samples, rng: rand.New(rand.NewSource(seed))}
}

func (s *Sim) Seed(seed int64) {
	s.rng = rand.New(rand.NewSource(seed))
}

func (s *Sim) ChooseTrump(v View) domain.Suit {
	return Rules{}.ChooseTrump(v)
}

func (s *Sim) Bid(v View) int {
	guess := Rules{}.Bid(v)
	var candidates []int
	for bid := max(0, guess-2); bid <= min(v.Round, guess+2); bid++ {
		if v.Forbidden == nil || bid != *v.Forbidden {
			candidates = append(candidates, bid)
		}
	}
	if len(candidates) == 1 {
		return candidates[0]
	}

	k := know(v)
	self := indexOf(v.Seats, v.Self)
	pending := v.BidOrder[len(v.Bids)+1:]
	var scratch fastRound
	buffers := make([][]domain.Card, len(v.Seats))
	totals := make([]float64, len(candidates))
	for range s.Samples {
		deal := newFastRound(s.sample(v, k))
		for i, bid := range candidates {
			deal.copyInto(&scratch, buffers)
			scratch.bids[self] = bid
			total := bid
			for _, other := range v.Bids {
				total += other
			}
			for j, id := range pending {
				seat := indexOf(v.Seats, id)
				var forbidden *int
				if v.NoMatchingBids && j == len(pending)-1 {
					if f, ok := domain.ForbiddenLastBid(v.Round, total); ok {
						forbidden = &f
					}
				}
				scratch.bids[seat] = quickBid(scratch.hands[seat], v.Trump, v.Round, forbidden)
				total += scratch.bids[seat]
			}
			scratch.rollout()
			totals[i] += float64(domain.CalculateRoundScore(bid, scratch.won[self]))
		}
	}
	return candidates[bestIndex(totals, indexOf(candidates, guess))]
}

func (s *Sim) Play(v View) domain.Card {
	legal := domain.LegalCardsToPlay(v.Hand, v.Trick.LeadSuit)
	if len(legal) == 1 {
		return legal[0]
	}
	k := know(v)
	candidates := distinct(legal, k)
	if len(candidates) == 1 {
		return candidates[0]
	}
	preferred := Rules{}.Play(v)

	self := indexOf(v.Seats, v.Self)
	bid := v.Bids[v.Self]
	var scratch fastRound
	buffers := make([][]domain.Card, len(v.Seats))
	totals := make([]float64, len(candidates))
	for range s.Samples {
		deal := newFastRound(s.sample(v, k))
		for i, c := range candidates {
			deal.copyInto(&scratch, buffers)
			scratch.play(self, cardIndex(scratch.hands[self], c.ID))
			scratch.rollout()
			totals[i] += float64(domain.CalculateRoundScore(bid, scratch.won[self]))
		}
	}
	tie := -1
	for i, c := range candidates {
		if c.ID == preferred.ID {
			tie = i
		}
	}
	return candidates[bestIndex(totals, tie)]
}

func cardIndex(hand []domain.Card, id string) int {
	for i, c := range hand {
		if c.ID == id {
			return i
		}
	}
	return -1
}

func bestIndex(totals []float64, preferred int) int {
	best := 0
	if preferred >= 0 {
		best = preferred
	}
	for i, total := range totals {
		if total > totals[best] {
			best = i
		}
	}
	return best
}

func indexOf[T comparable](values []T, want T) int {
	for i, v := range values {
		if v == want {
			return i
		}
	}
	return -1
}

func distinct(legal []domain.Card, k knowledge) []domain.Card {
	sorted := append([]domain.Card{}, legal...)
	sort.Slice(sorted, func(i, j int) bool {
		a, b := sorted[i], sorted[j]
		if a.Kind != b.Kind {
			return a.Kind < b.Kind
		}
		if a.Suit != b.Suit {
			return a.Suit < b.Suit
		}
		return a.Rank < b.Rank
	})
	var out []domain.Card
	for _, c := range sorted {
		if len(out) > 0 && equivalent(out[len(out)-1], c, k) {
			continue
		}
		out = append(out, c)
	}
	return out
}

func equivalent(a, b domain.Card, k knowledge) bool {
	if a.Kind != b.Kind {
		return false
	}
	if a.Kind != domain.Standard {
		return true
	}
	if a.Suit != b.Suit {
		return false
	}
	for _, r := range k.suitUnseen[a.Suit] {
		if r > a.Rank && r < b.Rank {
			return false
		}
	}
	return true
}

func (s *Sim) sample(v View, k knowledge) *round {
	others := make([]string, 0, len(v.Seats)-1)
	for _, id := range v.Seats {
		if id != v.Self {
			others = append(others, id)
		}
	}
	sort.SliceStable(others, func(i, j int) bool { return len(k.voids[others[i]]) > len(k.voids[others[j]]) })

	hands := map[string][]domain.Card{v.Self: append([]domain.Card{}, v.Hand...)}
	pool := append([]domain.Card{}, k.unseen...)
	for attempt := 0; ; attempt++ {
		s.rng.Shuffle(len(pool), func(i, j int) { pool[i], pool[j] = pool[j], pool[i] })
		if dealt, ok := dealRespectingVoids(pool, others, k, attempt < 8); ok {
			for id, hand := range dealt {
				hands[id] = hand
			}
			break
		}
	}

	bids := make(map[string]int, len(v.Bids))
	for id, bid := range v.Bids {
		bids[id] = bid
	}
	won := make(map[string]int, len(v.Seats))
	for id, n := range v.Won {
		won[id] = n
	}
	leader := 0
	first := v.Self
	if len(v.Trick.Plays) > 0 {
		first = v.Trick.Plays[0].PlayerID
	}
	for i, id := range v.Seats {
		if id == first {
			leader = i
		}
	}
	r := &round{
		seats:     v.Seats,
		hands:     hands,
		size:      v.Round,
		trump:     v.Trump,
		trumpCard: v.TrumpCard,
		bidOrder:  v.BidOrder,
		bids:      bids,
		won:       won,
		trick:     v.Trick,
		history:   v.History,
		leader:    leader,

		noMatchingBids: v.NoMatchingBids,
	}
	return r
}

func dealRespectingVoids(pool []domain.Card, players []string, k knowledge, strict bool) (map[string][]domain.Card, bool) {
	taken := make([]bool, len(pool))
	hands := make(map[string][]domain.Card, len(players))
	for _, id := range players {
		need := k.handSizes[id]
		hand := make([]domain.Card, 0, need)
		for i, c := range pool {
			if len(hand) == need {
				break
			}
			if taken[i] || strict && c.Kind == domain.Standard && k.voids[id][c.Suit] {
				continue
			}
			taken[i] = true
			hand = append(hand, c)
		}
		if len(hand) < need {
			return nil, false
		}
		hands[id] = hand
	}
	return hands, true
}

func (r *round) clone() *round {
	c := *r
	c.hands = make(map[string][]domain.Card, len(r.hands))
	for id, hand := range r.hands {
		c.hands[id] = append([]domain.Card(nil), hand...)
	}
	c.bids = make(map[string]int, len(r.bids))
	for id, bid := range r.bids {
		c.bids[id] = bid
	}
	c.won = make(map[string]int, len(r.won))
	for id, n := range r.won {
		c.won[id] = n
	}
	c.trick = domain.Trick{LeadSuit: r.trick.LeadSuit, Plays: r.trick.Plays[:len(r.trick.Plays):len(r.trick.Plays)]}
	c.history = r.history[:len(r.history):len(r.history)]
	return &c
}
