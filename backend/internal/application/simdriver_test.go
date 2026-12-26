package application

import (
	"reflect"
	"slices"
	"time"

	"trickster-backend/internal/domain"
)

func (s *simGame) pick(ids []string) string {
	return ids[s.rng.Intn(len(ids))]
}

func without(ids []string, drop string) []string {
	return slices.DeleteFunc(slices.Clone(ids), func(id string) bool { return id == drop })
}

func sortedIDs(snap simSnapshot) []string {
	return slices.Sorted(slices.Values(snap.seatIDs()))
}

func (s *simGame) playGame() {
	cutoff := 30 + s.rng.Intn(300)
	for step := range simMaxSteps {
		snap := s.snapshot()
		if snap.phase == PhaseFinished {
			s.verifyFinished(snap)
			return
		}
		if s.scenario.ending != endPlayedOut && step == cutoff {
			s.endEarly(snap)
			return
		}
		if s.scenario.drops {
			s.maybeDrop(snap)
		}
		s.stepOnce()
	}
	s.failf("game not finished after %d steps", simMaxSteps)
}

func (s *simGame) stepOnce() {
	snap := s.snapshot()
	actor := snap.expectedTurn()
	switch {
	case actor != "" && snap.connected[actor] && !s.isBot(snap, actor):
		s.humanMove(snap, actor)
	case s.clock.advanceToNext():
		after := s.check()
		offline := actor != "" && !snap.connected[actor] && !s.isBot(snap, actor)
		s.expect(!offline || reflect.DeepEqual(snap, after), "game moved on while %s, who is offline, had the turn", actor)
	default:
		offline := slices.DeleteFunc(humansOf(snap), func(id string) bool { return snap.connected[id] })
		s.expect(len(offline) > 0, "stuck in %s with no timers and nobody able to act", snap.phase)
		s.accept("reconnect "+offline[0], func() error { return s.hub.Reconnect(simTable, offline[0]) })
	}
}

func (s *simGame) isBot(snap simSnapshot, id string) bool {
	i := slices.IndexFunc(snap.players, func(p domain.Player) bool { return p.ID == id })
	return snap.players[i].Bot
}

func (s *simGame) verifyFinished(snap simSnapshot) {
	rounds := domain.DeckSize / len(snap.players)
	for id, standing := range snap.standings {
		s.expect(len(standing.Rounds) == rounds, "%s scored %d rounds, want %d", id, len(standing.Rounds), rounds)
	}
	host := snap.hostID
	s.reject("play after the end", func() error { return s.hub.PlayCard(simTable, host, "Hearts-1") })
	s.reject("start after the end", func() error { return s.hub.Start(simTable, host) })
	s.advance(time.Hour)
}

func (s *simGame) humanMove(snap simSnapshot, actor string) {
	view := s.pub.views[actor]
	if s.rng.Intn(3) == 0 {
		s.tryIllegal(snap, actor)
	}
	switch snap.phase {
	case PhaseChoosingTrump:
		suit := domain.Suits[s.rng.Intn(len(domain.Suits))]
		s.accept(actor+" chooses "+string(suit), func() error { return s.hub.ChooseTrump(simTable, actor, suit) })
	case PhaseBidding:
		var bids []int
		for bid := 0; bid <= snap.roundNumber; bid++ {
			if forbidden := snap.forbiddenBid(); forbidden == nil || *forbidden != bid {
				bids = append(bids, bid)
			}
		}
		bid := bids[s.rng.Intn(len(bids))]
		s.accept(actor+" bids", func() error { return s.hub.PlaceBid(simTable, actor, bid) })
	case PhasePlaying:
		var legal []domain.Card
		for _, card := range view.Hand {
			if simLegal(view.Hand, simLedSuit(snap.trick.Plays), card) {
				legal = append(legal, card)
			}
		}
		card := legal[s.rng.Intn(len(legal))]
		s.accept(actor+" plays "+card.ID, func() error { return s.hub.PlayCard(simTable, actor, card.ID) })
	}
}

type simAttempt struct {
	description string
	call        func() error
}

func (s *simGame) tryIllegal(snap simSnapshot, actor string) {
	hub, other := s.hub, s.pick(without(snap.seatIDs(), actor))
	late := "late"
	attempts := []simAttempt{
		{other + " plays out of turn", func() error { return hub.PlayCard(simTable, other, "Hearts-1") }},
		{other + " bids out of turn", func() error { return hub.PlaceBid(simTable, other, 0) }},
		{other + " chooses trump out of turn", func() error { return hub.ChooseTrump(simTable, other, domain.Hearts) }},
		{"host starts a running game", func() error { return hub.Start(simTable, snap.hostID) }},
		{"host adds a bot to a running game", func() error { return hub.AddBot(simTable, snap.hostID) }},
		{"host shuffles seats in a running game", func() error { return hub.ShuffleSeats(simTable, snap.hostID) }},
		{"late join", func() error { return hub.Join(simTable, late, late) }},
		{"ready in a running game", func() error { return hub.SetReady(simTable, actor, true) }},
		{"unknown player reconnects", func() error { return hub.Reconnect(simTable, late) }},
	}
	if other != snap.hostID && snap.connected[snap.hostID] {
		attempts = append(attempts, simAttempt{other + " cancels while the host is here", func() error { _, err := hub.Cancel(simTable, other); return err }})
	}
	hand := snap.hands[actor]
	switch snap.phase {
	case PhaseChoosingTrump:
		attempts = append(attempts,
			simAttempt{"invalid suit", func() error { return hub.ChooseTrump(simTable, actor, "Wands") }},
			simAttempt{"bid while choosing trump", func() error { return hub.PlaceBid(simTable, actor, 0) }},
			simAttempt{"play while choosing trump", func() error { return hub.PlayCard(simTable, actor, hand[0].ID) }})
	case PhaseBidding:
		attempts = append(attempts,
			simAttempt{"negative bid", func() error { return hub.PlaceBid(simTable, actor, -1) }},
			simAttempt{"bid above the round", func() error { return hub.PlaceBid(simTable, actor, snap.roundNumber+1) }},
			simAttempt{"play while bidding", func() error { return hub.PlayCard(simTable, actor, hand[0].ID) }},
			simAttempt{"trump while bidding", func() error { return hub.ChooseTrump(simTable, actor, domain.Hearts) }})
		if forbidden := snap.forbiddenBid(); forbidden != nil {
			attempts = append(attempts, simAttempt{"forbidden bid", func() error { return hub.PlaceBid(simTable, actor, *forbidden) }})
		}
	case PhasePlaying:
		attempts = append(attempts,
			simAttempt{"unknown card", func() error { return hub.PlayCard(simTable, actor, "Nope-1") }},
			simAttempt{"bid while playing", func() error { return hub.PlaceBid(simTable, actor, 0) }})
		if foreign := snap.hands[other]; len(foreign) > 0 {
			attempts = append(attempts, simAttempt{"someone else's card", func() error { return hub.PlayCard(simTable, actor, foreign[0].ID) }})
		}
		for _, card := range hand {
			if !simLegal(hand, simLedSuit(snap.trick.Plays), card) {
				attempts = append(attempts, simAttempt{"illegal card " + card.ID, func() error { return hub.PlayCard(simTable, actor, card.ID) }})
			}
		}
	}
	attempt := attempts[s.rng.Intn(len(attempts))]
	s.reject(attempt.description, attempt.call)
}

func (s *simGame) maybeDrop(snap simSnapshot) {
	if s.rng.Intn(30) != 0 {
		return
	}
	var online, offline []string
	for _, id := range humansOf(snap) {
		if snap.connected[id] {
			online = append(online, id)
		} else {
			offline = append(offline, id)
		}
	}
	switch {
	case len(offline) > 0 && s.rng.Intn(2) == 0:
		id := s.pick(offline)
		s.accept("reconnect "+id, func() error { return s.hub.Reconnect(simTable, id) })
	case len(online) > 1:
		id := s.pick(online)
		if s.rng.Intn(2) == 0 {
			s.accept("disconnect "+id, func() error { s.hub.Disconnect(simTable, id); return nil })
		} else {
			s.accept("leave "+id, func() error { s.hub.Leave(simTable, id); return nil })
		}
		s.expect(slices.Contains(humansOf(s.snapshot()), id), "%s lost the seat by dropping mid-game", id)
	}
}

func (s *simGame) endEarly(snap simSnapshot) {
	humans, host := humansOf(snap), snap.hostID
	var released []string
	switch s.scenario.ending {
	case endCancelledByHost:
		s.reject("guest cancels while the host is here", func() error { _, err := s.hub.Cancel(simTable, s.pick(without(humans, host))); return err })
		s.accept("host cancels", func() error { got, err := s.hub.Cancel(simTable, host); released = got; return err })
	case endCancelledByGuest:
		guest := s.pick(without(humans, host))
		s.accept("host disconnects", func() error { s.hub.Disconnect(simTable, host); return nil })
		s.expect(s.pub.views[guest].CanCancel, "guest cannot cancel although the host is gone")
		s.accept("guest cancels", func() error { got, err := s.hub.Cancel(simTable, guest); released = got; return err })
	case endAbandoned:
		for _, id := range humans {
			s.accept("disconnect "+id, func() error { s.hub.Disconnect(simTable, id); return nil })
		}
		s.advance(abandonedAfter)
		released = s.pub.released
	}
	s.expect(slices.Equal(slices.Sorted(slices.Values(released)), slices.Sorted(slices.Values(humans))), "released %v, want %v", released, humans)
	s.verifyClosed(humans)
}

func (s *simGame) verifyClosed(humans []string) {
	s.expect(s.snapshot().gone, "the table is still open")
	published := s.pub.published
	for _, id := range humans {
		s.reject("reconnect after close", func() error { return s.hub.Reconnect(simTable, id) })
		s.reject("play after close", func() error { return s.hub.PlayCard(simTable, id, "Hearts-1") })
	}
	s.advance(time.Hour)
	s.expect(published == s.pub.published, "views were published after the table closed")
}
