package application

import (
	"slices"

	"trickster-backend/internal/domain"
)

func (snap simSnapshot) startable() bool {
	if len(snap.players) < domain.MinPlayers {
		return false
	}
	for _, player := range snap.players {
		if !snap.connected[player.ID] || !(player.Bot || player.ID == snap.hostID || snap.ready[player.ID]) {
			return false
		}
	}
	return true
}

func (s *simGame) churnLobby() {
	for range 12 {
		snap := s.snapshot()
		humans := humansOf(snap)
		host, guests := snap.hostID, without(humans, snap.hostID)
		var bots []string
		for _, player := range snap.players {
			if player.Bot {
				bots = append(bots, player.ID)
			}
		}
		full := len(snap.players) == snap.seats
		switch s.rng.Intn(10) {
		case 0:
			if len(guests) > 0 {
				id, ready := s.pick(guests), s.rng.Intn(2) == 0
				s.accept("ready "+id, func() error { return s.hub.SetReady(simTable, id, ready) })
			}
		case 1:
			if !snap.startable() {
				s.reject("start before everyone is ready", func() error { return s.hub.Start(simTable, host) })
			}
		case 2:
			if len(guests) > 0 {
				guest := s.pick(guests)
				s.reject("guest adds a bot", func() error { return s.hub.AddBot(simTable, guest) })
				s.reject("guest moves a seat", func() error { return s.hub.MoveSeat(simTable, guest, host, 0) })
				s.reject("guest shuffles", func() error { return s.hub.ShuffleSeats(simTable, guest) })
				s.reject("guest removes a human", func() error { return s.hub.RemoveBot(simTable, guest, host) })
				s.reject("guest removes the host", func() error { return s.hub.RemovePlayer(simTable, guest, host) })
			}
		case 3:
			id, to := s.pick(snap.seatIDs()), s.rng.Intn(len(snap.players))
			s.accept("move seat", func() error { return s.hub.MoveSeat(simTable, host, id, to) })
			after := s.snapshot()
			s.expect(after.players[to].ID == id && slices.Equal(sortedIDs(snap), sortedIDs(after)), "move seat lost or misplaced %s", id)
		case 4:
			s.reject("move seat out of range", func() error { return s.hub.MoveSeat(simTable, host, host, len(snap.players)) })
			s.reject("move unknown player", func() error { return s.hub.MoveSeat(simTable, host, "nobody", 0) })
			if len(snap.players) > 1 {
				s.accept("shuffle seats", func() error { return s.hub.ShuffleSeats(simTable, host) })
				s.expect(slices.Equal(sortedIDs(snap), sortedIDs(s.snapshot())), "shuffle changed who is seated")
			}
		case 5:
			if full {
				s.reject("add bot to a full table", func() error { return s.hub.AddBot(simTable, host) })
			} else {
				s.accept("add bot", func() error { return s.hub.AddBot(simTable, host) })
			}
		case 6:
			if len(bots) > 0 {
				bot := s.pick(bots)
				s.accept("remove bot", func() error { return s.hub.RemoveBot(simTable, host, bot) })
				s.expect(!slices.Contains(s.snapshot().seatIDs(), bot), "bot still seated after removal")
			}
		case 7:
			s.guestLeavesAndSomeoneJoins(snap, guests, full)
		case 8:
			if len(humans) > 1 {
				s.accept("host leaves", func() error { s.hub.Leave(simTable, host); return nil })
				s.expect(s.snapshot().hostID == without(humans, host)[0], "host not handed to the first remaining human")
			}
		case 9:
			s.guestDrops(guests)
		}
	}
}

func (s *simGame) guestLeavesAndSomeoneJoins(snap simSnapshot, guests []string, full bool) {
	if len(guests) > 0 {
		id := s.pick(guests)
		s.accept("guest leaves", func() error { s.hub.Leave(simTable, id); return nil })
		s.expect(!slices.Contains(s.snapshot().seatIDs(), id), "guest still seated after leaving")
		full = false
	}
	id := s.newHumanID()
	if full {
		s.reject("join a full table", func() error { return s.hub.Join(simTable, id, id) })
		return
	}
	s.accept("join "+id, func() error { return s.hub.Join(simTable, id, id) })
}

func (s *simGame) guestDrops(guests []string) {
	if len(guests) == 0 {
		return
	}
	id := s.pick(guests)
	s.accept("disconnect "+id, func() error { s.hub.Disconnect(simTable, id); return nil })
	s.reject("start with "+id+" offline", func() error { return s.hub.Start(simTable, s.snapshot().hostID) })
	if s.rng.Intn(2) == 0 {
		s.advance(lobbyGrace / 2)
		s.accept("reconnect "+id, func() error { return s.hub.Reconnect(simTable, id) })
		s.advance(lobbyGrace)
		s.expect(slices.Contains(s.snapshot().seatIDs(), id), "%s was removed after reconnecting in time", id)
		return
	}
	s.advance(lobbyGrace)
	s.expect(!slices.Contains(s.snapshot().seatIDs(), id), "%s still seated after the grace period", id)
	s.expect(slices.Contains(s.pub.released, id), "seat of %s was not released", id)
}
