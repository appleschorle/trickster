package bot

import "trickster-backend/internal/domain"

type knowledge struct {
	unseen     []domain.Card
	suitUnseen map[domain.Suit][]int
	voids      map[string]map[domain.Suit]bool
	handSizes  map[string]int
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
		if c.Kind == domain.Standard {
			k.suitUnseen[c.Suit] = append(k.suitUnseen[c.Suit], c.Rank)
		}
	}
	for _, id := range v.Seats {
		k.handSizes[id] = v.handSize(id)
	}
	return k
}
