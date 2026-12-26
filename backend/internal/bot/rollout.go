package bot

import "trickster-backend/internal/domain"

const maxHand = 20

// rollout is a fixed-size value so copying it forks a simulated round. Its
// trick logic must stay equivalent to domain.DetermineTrickWinner and
// LeadSuitOf.
type rollout struct {
	hands    [domain.MaxPlayers][maxHand]domain.Card
	size     [domain.MaxPlayers]int
	bids     [domain.MaxPlayers]int
	won      [domain.MaxPlayers]int
	seats    int
	trump    *domain.Suit
	next     int
	plays    int
	best     domain.Card
	bestSeat int
	lead     domain.Suit
	hasLead  bool
	decided  bool
}

func newRollout(v View, hands deal, first int) rollout {
	r := rollout{seats: len(v.Seats), trump: v.Trump, next: first}
	for seat, id := range v.Seats {
		r.size[seat] = copy(r.hands[seat][:], hands[seat])
		r.bids[seat] = v.Bids[id]
		r.won[seat] = v.Won[id]
	}
	for _, play := range v.Trick.Plays {
		r.add(seatOf(v, play.PlayerID), play.Card)
	}
	return r
}

func (r rollout) withBid(seat, bid int) rollout {
	r.bids[seat] = bid
	return r
}

func (r rollout) afterPlay(seat int, card domain.Card) rollout {
	for i, c := range r.hands[seat][:r.size[seat]] {
		if c.ID == card.ID {
			r.play(seat, i)
			break
		}
	}
	return r
}

func (r rollout) tricksWon() [domain.MaxPlayers]int {
	for r.size[r.next] > 0 {
		seat := r.next
		r.play(seat, r.choose(seat))
	}
	return r.won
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

func (r *rollout) add(seat int, c domain.Card) {
	if r.plays == 0 || beats(c, r.best, r.lead, r.trump) {
		r.best, r.bestSeat = c, seat
	}
	if !r.decided && c.Kind != domain.Joker {
		r.decided = true
		r.hasLead = c.Kind == domain.Standard
		r.lead = c.Suit
	}
	r.plays++
	r.next = (seat + 1) % r.seats
	if r.plays == r.seats {
		r.won[r.bestSeat]++
		r.next = r.bestSeat
		r.plays = 0
		r.hasLead, r.decided = false, false
	}
}

func (r *rollout) play(seat, index int) {
	last := r.size[seat] - 1
	c := r.hands[seat][index]
	r.hands[seat][index] = r.hands[seat][last]
	r.size[seat] = last
	r.add(seat, c)
}

func (r *rollout) legal(c domain.Card, hand []domain.Card) bool {
	if !r.hasLead || c.Kind != domain.Standard || c.Suit == r.lead {
		return true
	}
	for _, h := range hand {
		if h.Kind == domain.Standard && h.Suit == r.lead {
			return false
		}
	}
	return true
}

// choose is the greedy policy every simulated player follows: win as cheaply
// as possible while short of the bid, otherwise lose as expensively as
// possible.
func (r *rollout) choose(seat int) int {
	hand := r.hands[seat][:r.size[seat]]
	wantsTrick := r.bids[seat] > r.won[seat]
	anyCard := func(domain.Card) bool { return true }
	if r.plays == 0 {
		return r.pick(hand, anyCard, wantsTrick)
	}
	legal := func(c domain.Card) bool { return r.legal(c, hand) }
	wins := func(c domain.Card) bool { return legal(c) && beats(c, r.best, r.lead, r.trump) }
	loses := func(c domain.Card) bool { return legal(c) && !beats(c, r.best, r.lead, r.trump) }
	if wantsTrick {
		if i := r.pick(hand, wins, false); i >= 0 {
			return i
		}
		return r.pick(hand, legal, false)
	}
	if i := r.pick(hand, loses, true); i >= 0 {
		return i
	}
	return r.pick(hand, legal, false)
}

func (r *rollout) pick(hand []domain.Card, ok func(domain.Card) bool, strongest bool) int {
	pick, pickStrength := -1, 0
	for i, c := range hand {
		if !ok(c) {
			continue
		}
		s := strength(c, r.trump)
		if pick < 0 || strongest && s > pickStrength || !strongest && s < pickStrength {
			pick, pickStrength = i, s
		}
	}
	return pick
}
