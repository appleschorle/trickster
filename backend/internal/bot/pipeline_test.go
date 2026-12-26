package bot

import (
	"fmt"
	"math/rand"
	"slices"
	"testing"

	"trickster-backend/internal/domain"
)

func dealOf(r *round) deal {
	d := make(deal, len(r.seats))
	for i, id := range r.seats {
		d[i] = r.hands[id]
	}
	return d
}

func randomMidRound(rng *rand.Rand, game int) *round {
	players := 3 + game%4
	size := 1 + rng.Intn(domain.MaxRounds(players))
	r := freshRound(players, size, int64(game))
	for _, id := range r.bidOrder {
		r.placeBid(id, rng.Intn(size+1))
	}
	for range rng.Intn(size * players) {
		id := r.toPlay()
		legal := domain.LegalCardsToPlay(r.hands[id], r.trick.LeadSuit)
		r.play(id, legal[rng.Intn(len(legal))])
	}
	return r
}

func TestRolloutAgreesWithTheDomainRules(t *testing.T) {
	rng := newRand(42)
	for game := range 300 {
		r := randomMidRound(rng, game)
		ro := newRollout(r.view(r.toPlay()), dealOf(r), slices.Index(r.seats, r.toPlay()))
		for !r.done() {
			id := r.toPlay()
			seat := slices.Index(r.seats, id)
			if ro.next != seat {
				t.Fatalf("game %d: rollout expects seat %d, domain expects %d", game, ro.next, seat)
			}
			hand := ro.hands[seat][:ro.size[seat]]
			for _, c := range hand {
				if ro.legal(c, hand) != domain.IsCardLegalToPlay(r.hands[id], r.trick.LeadSuit, c) {
					t.Fatalf("game %d: legality of %s differs", game, c.ID)
				}
			}
			legal := domain.LegalCardsToPlay(r.hands[id], r.trick.LeadSuit)
			c := legal[rng.Intn(len(legal))]
			ro = ro.afterPlay(seat, c)
			r.play(id, c)
		}
		for i, id := range r.seats {
			if ro.won[i] != r.won[id] {
				t.Fatalf("game %d: %s won %d tricks in the rollout, %d by the domain rules", game, id, ro.won[i], r.won[id])
			}
		}
	}
}

func TestRolloutFitsTheLargestHand(t *testing.T) {
	if got := domain.MaxRounds(3); got > maxHand {
		t.Fatalf("a 3 player round deals %d cards, rollout holds %d", got, maxHand)
	}
}

func TestRolloutForkLeavesTheOriginalUntouched(t *testing.T) {
	r := freshRound(4, 5, 8)
	original := newRollout(r.view("p0"), dealOf(r), 0)
	snapshot := original
	original.afterPlay(0, r.hands["p0"][0]).tricksWon()
	if original != snapshot {
		t.Fatalf("simulating a play changed the rollout it forked from")
	}
}

func TestDealsUseOnlyUnseenCardsAndRespectVoids(t *testing.T) {
	v := playingView(4, 6, 11, 5)
	k := know(v)
	self := slices.Index(v.Seats, v.Self)
	for _, d := range sampleDeals(newRand(2), v, k, 50) {
		seen := map[string]bool{}
		for seat, hand := range d {
			id := v.Seats[seat]
			if want := v.handSize(id); len(hand) != want {
				t.Fatalf("%s got %d cards, holds %d", id, len(hand), want)
			}
			for _, c := range hand {
				if seen[c.ID] {
					t.Fatalf("card %s dealt twice", c.ID)
				}
				seen[c.ID] = true
				if id != v.Self && c.Kind == domain.Standard && k.voids[id][c.Suit] {
					t.Fatalf("%s is void in %s but was dealt %s", id, c.Suit, c.ID)
				}
			}
		}
		if !slices.Equal(d[self], v.Hand) {
			t.Fatalf("own hand changed in a sampled deal")
		}
	}
}

func TestDistinctMergesCardsNoUnseenCardSeparates(t *testing.T) {
	hand := []domain.Card{card(domain.Hearts, 8), card(domain.Hearts, 9), card(domain.Hearts, 12)}
	k := know(View{Seats: []string{"a", "bot"}, Round: 3, Hand: hand})
	k.suitUnseen[domain.Hearts] = []int{11}
	got := distinct(hand, k)
	if len(got) != 2 || got[0].Rank != 8 || got[1].Rank != 12 {
		t.Fatalf("distinct kept %v, want the 8 and the queen", got)
	}
}

func TestExpectedValuesAveragesOverDeals(t *testing.T) {
	got := expectedValues([]int{1, 2}, make([]deal, 4), func(c int, _ deal) float64 { return float64(c) * 10 })
	if got[0] != 10 || got[1] != 20 {
		t.Fatalf("expected values %v, want [10 20]", got)
	}
}

func TestBestIndexPrefersTheTieBreakOnTies(t *testing.T) {
	if got := bestIndex([]float64{5, 5, 4}, 1); got != 1 {
		t.Fatalf("tie went to %d, want the preferred 1", got)
	}
	if got := bestIndex([]float64{5, 6, 4}, 0); got != 1 {
		t.Fatalf("picked %d, want the strictly best 1", got)
	}
	if got := bestIndex([]float64{5, 6}, -1); got != 1 {
		t.Fatalf("picked %d with no preference, want 1", got)
	}
}

func TestCandidateBidsStayInRangeAndSkipTheForbiddenBid(t *testing.T) {
	for forbidden := 0; forbidden <= 3; forbidden++ {
		v := View{
			Hand:      []domain.Card{ace(0), ace(1), card(domain.Spades, 13)},
			Round:     3,
			Trump:     new(domain.Spades),
			Forbidden: &forbidden,
		}
		for _, bid := range candidateBids(v) {
			if bid == forbidden || bid < 0 || bid > 3 {
				t.Fatalf("forbidden %d: candidate %d", forbidden, bid)
			}
		}
	}
}

func TestPendingBidsLeaveTheLastBidderOffTheForbiddenTotal(t *testing.T) {
	v := biddingView(4, 5, 6)
	r := withPendingBids(newRollout(v, dealOf(freshRound(4, 5, 6)), 0).withBid(seatOf(v, v.Self), 1), v, 1)
	total := 0
	for seat := range v.Seats {
		total += r.bids[seat]
	}
	if total == v.Round {
		t.Fatalf("bids total %d, which the last bidder may not complete when bids cannot match", total)
	}
}

func TestBotIsDeterministicForASeed(t *testing.T) {
	v := playingView(4, 8, 5, 3)
	if first, second := NewBot(DefaultSamples, 9).Play(v), NewBot(DefaultSamples, 9).Play(v); first.ID != second.ID {
		t.Fatalf("same seed chose %s then %s", first.ID, second.ID)
	}
	b := biddingView(4, 8, 5)
	firstBid, secondBid := NewBot(DefaultSamples, 9).Bid(b), NewBot(DefaultSamples, 9).Bid(b)
	if firstBid != secondBid {
		t.Fatalf("same seed bid %d then %d", firstBid, secondBid)
	}
}

func TestBotOnlyMakesLegalMovesAcrossManyGames(t *testing.T) {
	for game := range 12 {
		players := 3 + game%4
		seats := make([]Seat, players)
		for i := range seats {
			seats[i] = Seat{ID: fmt.Sprintf("p%d", i), Strategy: &auditor{t: t, inner: NewBot(8, int64(game))}}
		}
		PlayGame(seats, game%2 == 0, newRand(int64(game)))
	}
}

type auditor struct {
	t     *testing.T
	inner Strategy
}

func (a *auditor) ChooseTrump(v View) domain.Suit {
	suit := a.inner.ChooseTrump(v)
	if !suit.Valid() {
		a.t.Fatalf("invalid trump %q", suit)
	}
	return suit
}

func (a *auditor) Bid(v View) int {
	bid := a.inner.Bid(v)
	if bid < 0 || bid > v.Round || v.Forbidden != nil && bid == *v.Forbidden {
		a.t.Fatalf("illegal bid %d in round %d, forbidden %v", bid, v.Round, v.Forbidden)
	}
	return bid
}

func (a *auditor) Play(v View) domain.Card {
	card := a.inner.Play(v)
	if !domain.IsCardLegalToPlay(v.Hand, v.Trick.LeadSuit, card) {
		a.t.Fatalf("illegal card %s with hand %v and lead %v", card.ID, v.Hand, v.Trick.LeadSuit)
	}
	return card
}

func TestKnowledgeSpotsVoidsButNotAceOrJokerDiscards(t *testing.T) {
	trick := domain.Trick{
		LeadSuit: new(domain.Hearts),
		Plays: []domain.TrickPlay{
			{PlayerID: "a", Card: card(domain.Hearts, 9)},
			{PlayerID: "c", Card: card(domain.Clubs, 2)},
			{PlayerID: "d", Card: joker(0)},
			{PlayerID: "e", Card: ace(0)},
		},
	}
	v := View{Self: "bot", Seats: []string{"a", "c", "d", "e", "bot"}, Round: 3, History: []domain.Trick{trick}}
	k := know(v)
	if !k.voids["c"][domain.Hearts] {
		t.Fatalf("c discarded a club on a heart lead and should be known void in hearts")
	}
	if k.voids["d"][domain.Hearts] || k.voids["e"][domain.Hearts] {
		t.Fatalf("a joker or ace may be played while holding the lead suit, so it proves nothing")
	}
}
