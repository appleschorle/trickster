package bot

import (
	"math"

	"trickster-backend/internal/domain"
)

// fastRound is an index-based copy of a round for rollouts. Its trick logic
// must stay equivalent to domain.DetermineTrickWinner and LeadSuitOf.
type fastRound struct {
	hands    [][]domain.Card
	bids     []int
	won      []int
	trump    *domain.Suit
	next     int
	plays    int
	best     domain.Card
	bestSeat int
	lead     domain.Suit
	hasLead  bool
	decided  bool
}

func newFastRound(r *round) *fastRound {
	n := len(r.seats)
	f := &fastRound{
		hands: make([][]domain.Card, n),
		bids:  make([]int, n),
		won:   make([]int, n),
		trump: r.trump,
	}
	seat := map[string]int{}
	for i, id := range r.seats {
		seat[id] = i
		f.hands[i] = r.hands[id]
		f.bids[i] = r.bids[id]
		f.won[i] = r.won[id]
	}
	f.next = r.leader
	for _, play := range r.trick.Plays {
		f.add(seat[play.PlayerID], play.Card)
	}
	return f
}

func (f *fastRound) copyInto(dst *fastRound, buffers [][]domain.Card) {
	hands, bids, won := dst.hands[:0], dst.bids[:0], dst.won[:0]
	*dst = *f
	for i, hand := range f.hands {
		buffers[i] = append(buffers[i][:0], hand...)
		hands = append(hands, buffers[i])
	}
	dst.hands = hands
	dst.bids = append(bids, f.bids...)
	dst.won = append(won, f.won...)
}

func beats(c, best domain.Card, lead domain.Suit, trump *domain.Suit) bool {
	switch {
	case best.Kind == domain.Ace:
		return false
	case c.Kind == domain.Ace:
		return true
	case c.Kind == domain.Joker:
		return false
	case best.Kind == domain.Joker:
		return true
	}
	cTrump := trump != nil && c.Suit == *trump
	bestTrump := trump != nil && best.Suit == *trump
	switch {
	case cTrump && !bestTrump:
		return true
	case cTrump:
		return c.Rank > best.Rank
	case bestTrump:
		return false
	}
	return c.Suit == lead && c.Rank > best.Rank
}

func (f *fastRound) add(seat int, c domain.Card) {
	if f.plays == 0 || beats(c, f.best, f.lead, f.trump) {
		f.best, f.bestSeat = c, seat
	}
	if !f.decided && c.Kind != domain.Joker {
		f.decided = true
		f.hasLead = c.Kind == domain.Standard
		f.lead = c.Suit
	}
	f.plays++
	f.next = (seat + 1) % len(f.hands)
	if f.plays == len(f.hands) {
		f.won[f.bestSeat]++
		f.next = f.bestSeat
		f.plays = 0
		f.hasLead, f.decided = false, false
	}
}

func (f *fastRound) play(seat, index int) {
	hand := f.hands[seat]
	c := hand[index]
	hand[index] = hand[len(hand)-1]
	f.hands[seat] = hand[:len(hand)-1]
	f.add(seat, c)
}

func (f *fastRound) legal(c domain.Card, hand []domain.Card) bool {
	if !f.hasLead || c.Kind != domain.Standard || c.Suit == f.lead {
		return true
	}
	for _, h := range hand {
		if h.Kind == domain.Standard && h.Suit == f.lead {
			return false
		}
	}
	return true
}

func (f *fastRound) rollout() {
	for len(f.hands[f.next]) > 0 {
		seat := f.next
		f.play(seat, f.choose(seat))
	}
}

func (f *fastRound) choose(seat int) int {
	hand := f.hands[seat]
	want := f.bids[seat] > f.won[seat]
	pick, pickStrength := -1, 0
	better := func(s int, higher bool) bool {
		return pick < 0 || higher && s > pickStrength || !higher && s < pickStrength
	}
	if f.plays == 0 {
		for i, c := range hand {
			if s := strength(c, f.trump); better(s, want) {
				pick, pickStrength = i, s
			}
		}
		return pick
	}
	anyWin, anyLose := false, false
	for _, c := range hand {
		if !f.legal(c, hand) {
			continue
		}
		if beats(c, f.best, f.lead, f.trump) {
			anyWin = true
		} else {
			anyLose = true
		}
	}
	for i, c := range hand {
		if !f.legal(c, hand) {
			continue
		}
		wins := beats(c, f.best, f.lead, f.trump)
		s := strength(c, f.trump)
		switch {
		case want && anyWin:
			if wins && better(s, false) {
				pick, pickStrength = i, s
			}
		case want:
			if better(s, false) {
				pick, pickStrength = i, s
			}
		case anyLose:
			if !wins && better(s, true) {
				pick, pickStrength = i, s
			}
		default:
			if better(s, false) {
				pick, pickStrength = i, s
			}
		}
	}
	return pick
}

func quickBid(hand []domain.Card, trump *domain.Suit, size int, forbidden *int) int {
	expected := 0.0
	for _, c := range hand {
		expected += countValue(c, trump)
	}
	bid := min(int(math.Round(expected)), size)
	if forbidden != nil {
		bid = domain.AvoidBid(bid, *forbidden, size)
	}
	return bid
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
