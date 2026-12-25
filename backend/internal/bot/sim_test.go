package bot

import (
	"fmt"
	"maps"
	"testing"

	"trickster-backend/internal/domain"
)

func freshRound(players, size int, seed int64) *round {
	ids := make([]string, players)
	strategies := map[string]Strategy{}
	for i := range ids {
		ids[i] = fmt.Sprintf("p%d", i)
		strategies[ids[i]] = Basic{}
	}
	return dealRound(ids, 0, size, shuffled(newRand(seed)), true, strategies)
}

func benchmarkLead(b *testing.B, players, size int) {
	r := freshRound(players, size, 3)
	for _, id := range r.bidOrder {
		r.placeBid(id, size/players)
	}
	v := r.view(r.toPlay())
	sim := NewSim(DefaultSamples, 1)
	b.ResetTimer()
	for range b.N {
		sim.Play(v)
	}
}

func benchmarkBid(b *testing.B, players, size int) {
	r := freshRound(players, size, 3)
	v := r.view(r.bidOrder[0])
	sim := NewSim(DefaultSamples, 1)
	b.ResetTimer()
	for range b.N {
		sim.Bid(v)
	}
}

func BenchmarkSimLeadThreePlayersTwentyCards(b *testing.B) { benchmarkLead(b, 3, 20) }
func BenchmarkSimLeadSixPlayersTenCards(b *testing.B)      { benchmarkLead(b, 6, 10) }
func BenchmarkSimBidThreePlayersTwentyCards(b *testing.B)  { benchmarkBid(b, 3, 20) }
func BenchmarkSimBidSixPlayersTenCards(b *testing.B)       { benchmarkBid(b, 6, 10) }

func TestSimIsDeterministicForASeed(t *testing.T) {
	r := freshRound(4, 8, 5)
	for _, id := range r.bidOrder {
		r.placeBid(id, 2)
	}
	v := r.view(r.toPlay())
	first := NewSim(DefaultSamples, 9).Play(v)
	second := NewSim(DefaultSamples, 9).Play(v)
	if first.ID != second.ID {
		t.Fatalf("same seed chose %s then %s", first.ID, second.ID)
	}
}

func TestSimSamplesOnlyFromUnseenCardsAndRespectsVoids(t *testing.T) {
	r := freshRound(4, 6, 11)
	for _, id := range r.bidOrder {
		r.placeBid(id, 1)
	}
	for range 5 {
		r.play(r.toPlay(), domain.LegalCardsToPlay(r.hands[r.toPlay()], r.trick.LeadSuit)[0])
	}
	v := r.view(r.toPlay())
	k := know(v)
	sim := NewSim(DefaultSamples, 2)
	for range 50 {
		deal := sim.sample(v, k)
		seen := map[string]bool{}
		for id, hand := range deal.hands {
			if len(hand) != len(r.hands[id]) {
				t.Fatalf("%s got %d cards, holds %d", id, len(hand), len(r.hands[id]))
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
		for _, c := range v.Hand {
			for id, hand := range deal.hands {
				if id == v.Self {
					continue
				}
				for _, other := range hand {
					if other.ID == c.ID {
						t.Fatalf("own card %s dealt to %s", c.ID, id)
					}
				}
			}
		}
	}
}

func TestFastRoundAgreesWithTheDomainRules(t *testing.T) {
	rng := newRand(42)
	for game := range 300 {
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

		f := newFastRound(r.clone())
		for len(f.hands[f.next]) > 0 {
			seat := f.next
			id := r.seats[seat]
			if r.toPlay() != id {
				t.Fatalf("game %d: fast round expects %s, domain expects %s", game, id, r.toPlay())
			}
			legal := domain.LegalCardsToPlay(r.hands[id], r.trick.LeadSuit)
			c := legal[rng.Intn(len(legal))]
			for _, h := range f.hands[seat] {
				if f.legal(h, f.hands[seat]) != domain.IsCardLegalToPlay(r.hands[id], r.trick.LeadSuit, h) {
					t.Fatalf("game %d: legality of %s differs", game, h.ID)
				}
			}
			for i, h := range f.hands[seat] {
				if h.ID == c.ID {
					f.play(seat, i)
					break
				}
			}
			r.play(id, c)
		}
		for i, id := range r.seats {
			if f.won[i] != r.won[id] {
				t.Fatalf("game %d: %s won %d tricks in the fast round, %d by the domain rules", game, id, f.won[i], r.won[id])
			}
		}
	}
}

func (r *round) clone() *round {
	c := *r
	c.hands = make(map[string][]domain.Card, len(r.hands))
	for id, hand := range r.hands {
		c.hands[id] = append([]domain.Card(nil), hand...)
	}
	c.bids = make(map[string]int, len(r.bids))
	maps.Copy(c.bids, r.bids)
	c.won = make(map[string]int, len(r.won))
	maps.Copy(c.won, r.won)
	c.trick = domain.Trick{LeadSuit: r.trick.LeadSuit, Plays: r.trick.Plays[:len(r.trick.Plays):len(r.trick.Plays)]}
	c.history = r.history[:len(r.history):len(r.history)]
	return &c
}
