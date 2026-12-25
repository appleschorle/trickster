package bot

import "trickster-backend/internal/domain"

type knowledge struct {
	unseen      []domain.Card
	suitUnseen  map[domain.Suit][]int
	acesUnseen  int
	voids       map[string]map[domain.Suit]bool
	handSizes   map[string]int
	totalUnseen int
}

func know(v View) knowledge {
	known := map[string]bool{}
	for _, c := range v.Hand {
		known[c.ID] = true
	}
	if v.TrumpCard != nil {
		known[v.TrumpCard.ID] = true
	}
	voids := map[string]map[domain.Suit]bool{}
	note := func(trick domain.Trick) {
		for i, play := range trick.Plays {
			known[play.Card.ID] = true
			lead := domain.LeadSuitOf(trick.Plays[:i])
			if lead != nil && play.Card.Kind == domain.Standard && play.Card.Suit != *lead {
				if voids[play.PlayerID] == nil {
					voids[play.PlayerID] = map[domain.Suit]bool{}
				}
				voids[play.PlayerID][*lead] = true
			}
		}
	}
	for _, trick := range v.History {
		note(trick)
	}
	note(v.Trick)

	k := knowledge{suitUnseen: map[domain.Suit][]int{}, voids: voids, handSizes: map[string]int{}}
	for _, c := range domain.CreateDeck() {
		if known[c.ID] {
			continue
		}
		k.unseen = append(k.unseen, c)
		switch c.Kind {
		case domain.Ace:
			k.acesUnseen++
		case domain.Standard:
			k.suitUnseen[c.Suit] = append(k.suitUnseen[c.Suit], c.Rank)
		}
	}
	k.totalUnseen = len(k.unseen)
	for _, id := range v.Seats {
		k.handSizes[id] = v.handSize(id)
	}
	return k
}

func (k knowledge) higherInSuit(suit domain.Suit, rank int) int {
	n := 0
	for _, r := range k.suitUnseen[suit] {
		if r > rank {
			n++
		}
	}
	return n
}

// noneOf is the chance that h cards drawn from a pool of size pool contain
// none of the special cards.
func noneOf(pool, special, h int) float64 {
	if h <= 0 || special <= 0 {
		return 1
	}
	if pool-special < h {
		return 0
	}
	p := 1.0
	for i := range h {
		p *= float64(pool-special-i) / float64(pool-i)
	}
	return p
}

func (k knowledge) pool(player string) (int, map[domain.Suit]bool) {
	pool := k.totalUnseen
	voids := k.voids[player]
	for suit := range voids {
		pool -= len(k.suitUnseen[suit])
	}
	return pool, voids
}
