package bot

import (
	"math/rand"

	"trickster-backend/internal/domain"
)

type Seat struct {
	ID       string
	Strategy Strategy
}

type Result struct {
	Scores map[string]int
	Hits   map[string]int
	Rounds int
}

func PlayGame(seats []Seat, noMatchingBids bool, rng *rand.Rand) Result {
	ids := make([]string, len(seats))
	strategies := make(map[string]Strategy, len(seats))
	for i, seat := range seats {
		ids[i] = seat.ID
		strategies[seat.ID] = seat.Strategy
	}

	result := Result{Scores: map[string]int{}, Hits: map[string]int{}}
	for size := 1; size <= domain.MaxRounds(len(ids)); size++ {
		dealer := (size - 1) % len(ids)
		r := dealRound(ids, dealer, size, shuffled(rng), noMatchingBids, strategies)
		r.runBidding(strategies)
		r.runPlay(strategies)
		for _, id := range ids {
			bid := r.bids[id]
			result.Scores[id] += domain.CalculateRoundScore(bid, r.won[id])
			if bid == r.won[id] {
				result.Hits[id]++
			}
		}
		result.Rounds++
	}
	return result
}

func shuffled(rng *rand.Rand) []domain.Card {
	deck := domain.CreateDeck()
	rng.Shuffle(len(deck), func(i, j int) { deck[i], deck[j] = deck[j], deck[i] })
	return deck
}

type round struct {
	seats          []string
	hands          map[string][]domain.Card
	size           int
	trump          *domain.Suit
	trumpCard      *domain.Card
	bidOrder       []string
	bids           map[string]int
	won            map[string]int
	trick          domain.Trick
	history        []domain.Trick
	leader         int
	noMatchingBids bool
}

func dealRound(seats []string, dealer, size int, deck []domain.Card, noMatchingBids bool, strategies map[string]Strategy) *round {
	players := make([]domain.Player, len(seats))
	for i, id := range seats {
		players[i] = domain.Player{ID: id}
	}
	dealt := domain.DealRound(deck, players, size)
	first := (dealer + 1) % len(seats)
	r := &round{
		seats:          seats,
		hands:          dealt.Hands,
		size:           size,
		trumpCard:      dealt.FlippedCard,
		bidOrder:       rotate(seats, first),
		bids:           map[string]int{},
		won:            map[string]int{},
		trick:          domain.EmptyTrick(),
		leader:         first,
		noMatchingBids: noMatchingBids,
	}
	resolution := domain.ResolveTrumpFromFlip(dealt.FlippedCard)
	switch resolution.Type {
	case domain.TrumpFixed:
		suit := resolution.Suit
		r.trump = &suit
	case domain.TrumpDealerChoice:
		dealerID := seats[dealer]
		suit := strategies[dealerID].ChooseTrump(r.view(dealerID))
		if !suit.Valid() {
			suit = domain.Suits[0]
		}
		r.trump = &suit
	}
	return r
}

func rotate(seats []string, start int) []string {
	order := make([]string, len(seats))
	for i := range seats {
		order[i] = seats[(start+i)%len(seats)]
	}
	return order
}

func (r *round) view(id string) View {
	v := View{
		Self:      id,
		Seats:     r.seats,
		Hand:      r.hands[id],
		Round:     r.size,
		Trump:     r.trump,
		TrumpCard: r.trumpCard,
		BidOrder:  r.bidOrder,
		Bids:      r.bids,
		Won:       r.won,
		Trick:     r.trick,
		History:   r.history,

		NoMatchingBids: r.noMatchingBids,
	}
	if forbidden, ok := r.forbidden(id); ok {
		v.Forbidden = &forbidden
	}
	return v
}

func (r *round) forbidden(id string) (int, bool) {
	last := r.bidOrder[len(r.bidOrder)-1]
	if !r.noMatchingBids || id != last || len(r.bids) != len(r.seats)-1 {
		return 0, false
	}
	others := 0
	for _, bid := range r.bids {
		others += bid
	}
	return domain.ForbiddenLastBid(r.size, others)
}

func (r *round) runBidding(strategies map[string]Strategy) {
	for _, id := range r.bidOrder[len(r.bids):] {
		r.placeBid(id, strategies[id].Bid(r.view(id)))
	}
}

func (r *round) placeBid(id string, bid int) {
	bid = max(0, min(bid, r.size))
	if forbidden, ok := r.forbidden(id); ok {
		bid = domain.AvoidBid(bid, forbidden, r.size)
	}
	r.bids[id] = bid
}

func (r *round) toPlay() string {
	return r.seats[(r.leader+len(r.trick.Plays))%len(r.seats)]
}

func (r *round) done() bool {
	return len(r.hands[r.toPlay()]) == 0
}

func (r *round) runPlay(strategies map[string]Strategy) {
	for !r.done() {
		id := r.toPlay()
		r.play(id, strategies[id].Play(r.view(id)))
	}
}

func (r *round) play(id string, card domain.Card) {
	hand := r.hands[id]
	if !domain.IsCardLegalToPlay(hand, r.trick.LeadSuit, card) {
		card = domain.LegalCardsToPlay(hand, r.trick.LeadSuit)[0]
	}
	remaining := make([]domain.Card, 0, len(hand)-1)
	for _, c := range hand {
		if c.ID != card.ID {
			remaining = append(remaining, c)
		}
	}
	r.hands[id] = remaining

	plays := append(r.trick.Plays[:len(r.trick.Plays):len(r.trick.Plays)], domain.TrickPlay{PlayerID: id, Card: card})
	r.trick = domain.Trick{LeadSuit: domain.LeadSuitOf(plays), Plays: plays}
	if len(plays) < len(r.seats) {
		return
	}
	winner, _ := domain.DetermineTrickWinner(r.trick, r.trump)
	r.won[winner]++
	r.history = append(r.history[:len(r.history):len(r.history)], r.trick)
	r.trick = domain.EmptyTrick()
	for i, seat := range r.seats {
		if seat == winner {
			r.leader = i
		}
	}
}
