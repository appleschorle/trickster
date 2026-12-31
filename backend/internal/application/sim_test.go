package application

import (
	"flag"
	"fmt"
	"math/rand"
	"reflect"
	"runtime/debug"
	"slices"
	"strings"
	"testing"
	"time"

	"trickster-backend/internal/bot"
	"trickster-backend/internal/domain"
)

var simGames = flag.Int("sim.games", 0, "total simulated games to play; 0 plays a few fixed seeds per scenario")

const (
	simTable       = "SIM"
	simMaxSteps    = 20000
	simDefaultSeed = 2
)

type simEnding int

const (
	endPlayedOut simEnding = iota
	endCancelledByHost
	endCancelledByGuest
	endAbandoned
)

type simScenario struct {
	name   string
	seats  int
	humans int
	churn  bool
	drops  bool
	ending simEnding
}

func simScenarios() []simScenario {
	var scenarios []simScenario
	for seats := domain.MinPlayers; seats <= domain.MaxPlayers; seats++ {
		scenarios = append(scenarios,
			simScenario{name: fmt.Sprintf("%dp host and bots", seats), seats: seats, humans: 1},
			simScenario{name: fmt.Sprintf("%dp all humans", seats), seats: seats, humans: seats},
			simScenario{name: fmt.Sprintf("%dp lobby churn and drops", seats), seats: seats, humans: 2, churn: true, drops: true},
		)
	}
	return append(scenarios,
		simScenario{name: "4p cancelled by host", seats: 4, humans: 3, ending: endCancelledByHost},
		simScenario{name: "4p cancelled by guest after host left", seats: 4, humans: 3, ending: endCancelledByGuest},
		simScenario{name: "5p abandoned", seats: 5, humans: 3, ending: endAbandoned},
	)
}

func TestSimulation(t *testing.T) {
	scenarios := simScenarios()
	games := simDefaultSeed
	if *simGames > 0 {
		games = (*simGames + len(scenarios) - 1) / len(scenarios)
	}
	for _, scenario := range scenarios {
		t.Run(scenario.name, func(t *testing.T) {
			for seed := int64(1); seed <= int64(games); seed++ {
				t.Run(fmt.Sprintf("seed=%d", seed), func(t *testing.T) { newSimGame(t, scenario, seed).play() })
			}
		})
	}
}

type simPublisher struct {
	views     map[string]View
	published int
	released  []string
}

func (p *simPublisher) PublishState(playerID string, view View) {
	p.views[playerID] = view
	p.published++
}

func (p *simPublisher) PublishReaction(string, ReactionEvent) {}

func (p *simPublisher) ReleaseSeats(ids []string) { p.released = append(p.released, ids...) }

type simGame struct {
	t        *testing.T
	scenario simScenario
	seed     int64
	rng      *rand.Rand
	hub      *Hub
	pub      *simPublisher
	clock    *fakeClock
	events   []string
	humanSeq int
}

func newSimGame(t *testing.T, scenario simScenario, seed int64) *simGame {
	pub := &simPublisher{views: map[string]View{}}
	clock := newFakeClock()
	hub := NewHub(pub, pub, clock)
	deckRng := rand.New(rand.NewSource(seed))
	hub.configure = func(g *Game) {
		g.newDeck = func() []domain.Card {
			deck := domain.CreateDeck()
			deckRng.Shuffle(len(deck), func(i, j int) { deck[i], deck[j] = deck[j], deck[i] })
			return deck
		}
		g.strategy = func() bot.Strategy { return bot.Basic{} }
	}
	return &simGame{t: t, scenario: scenario, seed: seed, rng: rand.New(rand.NewSource(seed + 1000)), hub: hub, pub: pub, clock: clock}
}

func (s *simGame) failf(format string, args ...any) {
	s.t.Helper()
	tail := s.events[max(len(s.events)-40, 0):]
	s.t.Fatalf("%s seed %d: %s\nlast events:\n  %s\nreplay: go test ./internal/application -run '^TestSimulation$/%s/seed=%d$'",
		s.scenario.name, s.seed, fmt.Sprintf(format, args...), strings.Join(tail, "\n  "), strings.ReplaceAll(s.scenario.name, " ", "_"), s.seed)
}

func (s *simGame) snapshot() simSnapshot {
	game, ok := s.hub.game(simTable)
	if !ok {
		return simSnapshot{gone: true}
	}
	return snapshotOf(game)
}

func (s *simGame) check() simSnapshot {
	s.t.Helper()
	snap := s.snapshot()
	if err := snap.violation(); err != nil {
		s.failf("invariant broken: %v", err)
	}
	if snap.gone || snap.closed {
		return snap
	}
	for _, player := range snap.players {
		if player.Bot {
			continue
		}
		if err := snap.viewViolation(player.ID, s.pub.views[player.ID]); err != nil {
			s.failf("%s received a bad view: %v", player.ID, err)
		}
	}
	return snap
}

func (s *simGame) call(description string, wantErr bool, f func() error) {
	s.t.Helper()
	s.events = append(s.events, description)
	before, published := s.snapshot(), s.pub.published
	err := f()
	after := s.check()
	switch {
	case !wantErr && err != nil:
		s.failf("%s was rejected: %v", description, err)
	case wantErr && err == nil:
		s.failf("%s was accepted", description)
	case wantErr && (!reflect.DeepEqual(before, after) || published != s.pub.published):
		s.failf("%s was rejected but changed the game or published a view", description)
	}
}

func (s *simGame) accept(description string, f func() error) {
	s.t.Helper()
	s.call(description, false, f)
}

func (s *simGame) reject(description string, f func() error) {
	s.t.Helper()
	s.call(description, true, f)
}

func (s *simGame) advance(d time.Duration) simSnapshot {
	s.events = append(s.events, fmt.Sprintf("advance %s", d))
	s.clock.Advance(d)
	return s.check()
}

func (s *simGame) expect(ok bool, format string, args ...any) {
	s.t.Helper()
	if !ok {
		s.failf(format, args...)
	}
}

func (s *simGame) play() {
	defer func() {
		if r := recover(); r != nil {
			s.failf("panic: %v\n%s", r, debug.Stack())
		}
	}()
	s.openTable()
	if s.scenario.churn {
		s.churnLobby()
	}
	s.startGame()
	s.playGame()
}

func humansOf(snap simSnapshot) []string {
	var ids []string
	for _, player := range snap.players {
		if !player.Bot {
			ids = append(ids, player.ID)
		}
	}
	return ids
}

func (s *simGame) newHumanID() string {
	s.humanSeq++
	return fmt.Sprintf("h%d", s.humanSeq)
}

func (s *simGame) openTable() {
	noMatching := s.rng.Intn(2) == 0
	host := s.newHumanID()
	s.accept("create", func() error { return s.hub.Create(simTable, host, host, s.scenario.seats, noMatching) })
	for range s.scenario.humans - 1 {
		id := s.newHumanID()
		s.accept("join "+id, func() error { return s.hub.Join(simTable, id, id) })
	}
}

func (s *simGame) startGame() {
	snap := s.snapshot()
	for _, id := range humansOf(snap) {
		s.accept("reconnect "+id, func() error { return s.hub.Reconnect(simTable, id) })
		if id != snap.hostID {
			s.accept("ready "+id, func() error { return s.hub.SetReady(simTable, id, true) })
		}
	}
	target := max(domain.MinPlayers, len(snap.players)+s.rng.Intn(s.scenario.seats-len(snap.players)+1))
	for len(s.snapshot().players) < target {
		s.accept("add bot", func() error { return s.hub.AddBot(simTable, s.snapshot().hostID) })
	}
	if guests := slices.DeleteFunc(humansOf(s.snapshot()), func(id string) bool { return id == s.snapshot().hostID }); len(guests) > 0 {
		s.reject("guest starts", func() error { return s.hub.Start(simTable, guests[0]) })
	}
	s.accept("start", func() error { return s.hub.Start(simTable, s.snapshot().hostID) })
	s.expect(s.snapshot().phase != PhaseLobby, "game did not leave the lobby")
}

func TestSimulationInvariantsCatchCorruption(t *testing.T) {
	s := newSimGame(t, simScenario{name: "corruption", seats: 4, humans: 1}, 1)
	s.openTable()
	s.startGame()
	for snap := s.snapshot(); snap.phase != PhasePlaying || len(snap.history) < 2 || len(snap.trick.Plays) == 0; snap = s.snapshot() {
		s.stepOnce()
	}
	snap := s.snapshot()
	if err := snap.violation(); err != nil {
		t.Fatal(err)
	}
	host := snap.hostID

	corruptions := map[string]func(*simSnapshot){
		"duplicate card": func(c *simSnapshot) {
			c.hands = map[string][]domain.Card{host: append(slices.Clone(c.hands[host]), c.history[0].Plays[0].Card)}
		},
		"missing card": func(c *simSnapshot) { c.hands = map[string][]domain.Card{host: nil} },
		"wrong dealer": func(c *simSnapshot) { c.dealerIndex = (c.dealerIndex + 1) % len(c.players) },
		"wrong tricks": func(c *simSnapshot) {
			standing := c.standings[host]
			standing.TricksWon++
			c.standings = map[string]PlayerStanding{host: standing}
		},
		"wrong score": func(c *simSnapshot) {
			standing := c.standings[host]
			standing.Score += 10
			c.standings = map[string]PlayerStanding{host: standing}
		},
		"wrong turn": func(c *simSnapshot) { c.trick.Plays = c.trick.Plays[:len(c.trick.Plays)-1] },
		"wrong trump": func(c *simSnapshot) {
			c.trumpSuit = new(domain.Suit("Wands"))
		},
	}
	for name, corrupt := range corruptions {
		t.Run(name, func(t *testing.T) {
			broken := s.snapshot()
			corrupt(&broken)
			if broken.violation() == nil {
				t.Fatal("corruption went unnoticed")
			}
		})
	}
}
