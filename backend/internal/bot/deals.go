package bot

import (
	"cmp"
	"math/rand"
	"slices"
	"sort"

	"trickster-backend/internal/domain"
)

// deal holds every seat's hand, indexed like View.Seats.
type deal [][]domain.Card

func seatOf(v View, id string) int { return slices.Index(v.Seats, id) }

func sampleDeals(rng *rand.Rand, v View, k knowledge, n int) []deal {
	opponents := mostConstrainedFirst(v, k)
	deals := make([]deal, n)
	for i := range deals {
		deals[i] = sampleDeal(rng, v, k, opponents)
	}
	return deals
}

func mostConstrainedFirst(v View, k knowledge) []string {
	opponents := slices.DeleteFunc(slices.Clone(v.Seats), func(id string) bool { return id == v.Self })
	sort.SliceStable(opponents, func(i, j int) bool { return len(k.voids[opponents[i]]) > len(k.voids[opponents[j]]) })
	return opponents
}

func sampleDeal(rng *rand.Rand, v View, k knowledge, opponents []string) deal {
	pool := slices.Clone(k.unseen)
	for attempt := 0; ; attempt++ {
		rng.Shuffle(len(pool), func(i, j int) { pool[i], pool[j] = pool[j], pool[i] })
		hands, ok := dealRespectingVoids(pool, opponents, k, attempt < 8)
		if !ok {
			continue
		}
		d := make(deal, len(v.Seats))
		d[seatOf(v, v.Self)] = v.Hand
		for i, id := range opponents {
			d[seatOf(v, id)] = hands[i]
		}
		return d
	}
}

func dealRespectingVoids(pool []domain.Card, players []string, k knowledge, strict bool) ([][]domain.Card, bool) {
	taken := make([]bool, len(pool))
	hands := make([][]domain.Card, len(players))
	for p, id := range players {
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
		hands[p] = hand
	}
	return hands, true
}

// distinct drops cards that no unseen card separates from a stronger one in
// the same suit, since simulating both would give identical results.
func distinct(legal []domain.Card, k knowledge) []domain.Card {
	sorted := slices.SortedFunc(slices.Values(legal), compareCards)
	var out []domain.Card
	for _, c := range sorted {
		if len(out) > 0 && equivalent(out[len(out)-1], c, k) {
			continue
		}
		out = append(out, c)
	}
	return out
}

func compareCards(a, b domain.Card) int {
	return cmp.Or(cmp.Compare(a.Kind, b.Kind), cmp.Compare(a.Suit, b.Suit), cmp.Compare(a.Rank, b.Rank))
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
