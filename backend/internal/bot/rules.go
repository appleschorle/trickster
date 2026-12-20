package bot

import (
	"math"

	"trickster-backend/internal/domain"
)

type Rules struct{}

func (Rules) ChooseTrump(v View) domain.Suit {
	best, bestValue := domain.Suits[0], math.Inf(-1)
	k := know(v)
	for _, suit := range domain.Suits {
		v.Trump = &suit
		_, value := bestBid(v, bidChances(v, k))
		if value > bestValue {
			best, bestValue = suit, value
		}
	}
	return best
}

func (Rules) Bid(v View) int {
	bid, _ := bestBid(v, bidChances(v, know(v)))
	return bid
}

func bidChances(v View, k knowledge) []float64 {
	chances := cardWinChances(v, k)
	for i, c := range v.Hand {
		chances[i] = (chances[i] + countValue(c, v.Trump)) / 2
	}
	return chances
}

func countValue(c domain.Card, trump *domain.Suit) float64 {
	switch {
	case c.Kind == domain.Ace:
		return 0.95
	case c.Kind != domain.Standard:
		return 0
	case trump != nil && c.Suit == *trump && c.Rank >= 10:
		return 0.9
	case trump != nil && c.Suit == *trump && c.Rank >= 6:
		return 0.5
	case trump != nil && c.Suit == *trump:
		return 0.2
	case c.Rank == 13:
		return 0.6
	case c.Rank == 12:
		return 0.3
	}
	return 0.03
}

func bestBid(v View, chances []float64) (int, float64) {
	odds := trickOdds(chances)
	best, bestValue := 0, math.Inf(-1)
	for bid := 0; bid <= v.Round; bid++ {
		if v.Forbidden != nil && bid == *v.Forbidden {
			continue
		}
		value := 0.0
		for won, p := range odds {
			value += p * float64(domain.CalculateRoundScore(bid, won))
		}
		if value > bestValue {
			best, bestValue = bid, value
		}
	}
	return best, bestValue
}

func cardWinChances(v View, k knowledge) []float64 {
	var deck []float64
	for _, c := range domain.CreateDeck() {
		if v.TrumpCard == nil || c.ID != v.TrumpCard.ID {
			deck = append(deck, rawWinChance(v, k, c))
		}
	}
	gamma := calibrate(deck, 1/float64(len(v.Seats)))
	contest := contention(v)
	chances := make([]float64, 0, len(v.Hand))
	for _, c := range v.Hand {
		chances = append(chances, min(0.97, math.Pow(rawWinChance(v, k, c), gamma)*contest))
	}
	return chances
}

func calibrate(raw []float64, target float64) float64 {
	mean := func(gamma float64) float64 {
		total := 0.0
		for _, p := range raw {
			if p > 0 {
				total += math.Pow(p, gamma)
			}
		}
		return total / float64(len(raw))
	}
	lo, hi := 0.01, 8.0
	for range 30 {
		mid := (lo + hi) / 2
		if mean(mid) > target {
			lo = mid
		} else {
			hi = mid
		}
	}
	return (lo + hi) / 2
}

func rawWinChance(v View, k knowledge, c domain.Card) float64 {
	opponents := len(v.Seats) - 1
	switch c.Kind {
	case domain.Joker:
		return 0
	case domain.Ace:
		return 1 - 0.35*float64(k.acesUnseen)/float64(domain.AcesPerDeck)*float64(opponents)/float64(domain.MaxPlayers)
	}
	lead := c.Suit
	p := 1.0
	for range opponents {
		p *= 1 - 0.7*beatChance(k, k.totalUnseen, nil, v.Round, c, &lead, v.Trump)
	}
	return p
}

func contention(v View) float64 {
	n := len(v.Seats)
	if n < 2 || v.Round == 0 {
		return 1
	}
	known, unknown := 0, 0
	for _, id := range v.Seats {
		if id == v.Self {
			continue
		}
		if bid, ok := v.Bids[id]; ok {
			known += bid
		} else {
			unknown++
		}
	}
	expected := float64(known) + float64(unknown)*float64(v.Round)/float64(n)
	fair := float64(v.Round) * float64(n-1) / float64(n)
	return max(0.75, min(1.25, 1+0.25*(1-expected/fair)))
}

func trickOdds(chances []float64) []float64 {
	odds := []float64{1}
	for _, p := range chances {
		next := make([]float64, len(odds)+1)
		for k, q := range odds {
			next[k] += q * (1 - p)
			next[k+1] += q * p
		}
		odds = next
	}
	return odds
}

// beatChance estimates whether a player holding h unknown cards can beat c
// in a trick led in lead. voids may be nil when nothing is known yet.
func beatChance(k knowledge, pool int, voids map[domain.Suit]bool, h int, c domain.Card, lead, trump *domain.Suit) float64 {
	pAce := 1 - noneOf(pool, k.acesUnseen, h)
	isTrump := trump != nil && c.Suit == *trump

	pHigher := 0.0
	if !voids[c.Suit] {
		pHigher = 1 - noneOf(pool, k.higherInSuit(c.Suit, c.Rank), h)
	}
	voidInLead := 1.0
	if lead != nil && !voids[*lead] {
		voidInLead = noneOf(pool, len(k.suitUnseen[*lead]), h)
	}
	pTrump := 0.0
	switch {
	case isTrump && lead != nil && *lead != c.Suit:
		pHigher *= voidInLead
	case !isTrump && trump != nil && !voids[*trump]:
		pTrump = voidInLead * (1 - noneOf(pool, len(k.suitUnseen[*trump]), h))
	}
	return 1 - (1-pAce)*(1-pHigher)*(1-pTrump)
}

func eagerness(v View, id string) float64 {
	bid, ok := v.Bids[id]
	if !ok {
		return 0.6
	}
	if bid > v.Won[id] {
		return 0.9
	}
	return 0.3
}

func laterPlayers(v View) []string {
	n := len(v.Seats)
	self := 0
	for i, id := range v.Seats {
		if id == v.Self {
			self = i
		}
	}
	later := make([]string, 0, n-1-len(v.Trick.Plays))
	for i := 1; i < n-len(v.Trick.Plays); i++ {
		later = append(later, v.Seats[(self+i)%n])
	}
	return later
}

func winChance(v View, k knowledge, later []string, c domain.Card) float64 {
	if !winsNow(v.Trick, v.Trump, v.Self, c) {
		return 0
	}
	if len(later) == 0 {
		return 1
	}
	if c.Kind == domain.Joker {
		return 0
	}
	if c.Kind == domain.Ace {
		return 1
	}
	plays := append(append([]domain.TrickPlay{}, v.Trick.Plays...), domain.TrickPlay{PlayerID: v.Self, Card: c})
	lead := domain.LeadSuitOf(plays)
	p := 1.0
	for _, id := range later {
		pool, voids := k.pool(id)
		p *= 1 - eagerness(v, id)*beatChance(k, pool, voids, k.handSizes[id], c, lead, v.Trump)
	}
	return p
}

func (Rules) Play(v View) domain.Card {
	legal := domain.LegalCardsToPlay(v.Hand, v.Trick.LeadSuit)
	if len(legal) == 1 {
		return legal[0]
	}
	k := know(v)
	later := laterPlayers(v)
	chances := make([]float64, len(legal))
	for i, c := range legal {
		chances[i] = winChance(v, k, later, c)
	}

	need := v.Bids[v.Self] - v.Won[v.Self]
	if need > 0 {
		return playToWin(v, legal, chances, need)
	}
	return playToDuck(v, legal, chances)
}

func playToWin(v View, legal []domain.Card, chances []float64, need int) domain.Card {
	urgency := float64(need) / float64(len(v.Hand))
	if urgency >= 1 {
		return pick(legal, func(i, j int) bool {
			return chances[i] > chances[j] || chances[i] == chances[j] && strength(legal[i], v.Trump) < strength(legal[j], v.Trump)
		})
	}
	threshold := 0.65 - 0.3*urgency
	best := -1
	for i, c := range legal {
		if chances[i] >= threshold && (best < 0 || strength(c, v.Trump) < strength(legal[best], v.Trump)) {
			best = i
		}
	}
	if best >= 0 {
		return legal[best]
	}
	return pick(legal, func(i, j int) bool {
		return discardRank(legal[i], v.Trump) < discardRank(legal[j], v.Trump)
	})
}

func playToDuck(v View, legal []domain.Card, chances []float64) domain.Card {
	lowest := 1.0
	for _, p := range chances {
		lowest = min(lowest, p)
	}
	return pick(legal, func(i, j int) bool {
		safeI, safeJ := chances[i] <= lowest+0.05, chances[j] <= lowest+0.05
		if safeI != safeJ {
			return safeI
		}
		return strength(legal[i], v.Trump) > strength(legal[j], v.Trump)
	})
}

func discardRank(c domain.Card, trump *domain.Suit) int {
	if c.Kind == domain.Joker {
		return 50
	}
	return strength(c, trump)
}

func pick(cards []domain.Card, better func(i, j int) bool) domain.Card {
	best := 0
	for i := 1; i < len(cards); i++ {
		if better(i, best) {
			best = i
		}
	}
	return cards[best]
}
