package application

import (
	"errors"
	"fmt"
	"maps"
	"slices"

	"trickster-backend/internal/domain"
)

type simSnapshot struct {
	gone           bool
	closed         bool
	phase          GamePhase
	hostID         string
	seats          int
	noMatchingBids bool
	players        []domain.Player
	connected      map[string]bool
	ready          map[string]bool
	dealerIndex    int
	roundNumber    int
	trumpCard      *domain.Card
	trumpSuit      *domain.Suit
	hands          map[string][]domain.Card
	turnOrder      []string
	turnPointer    int
	trick          domain.Trick
	history        []domain.Trick
	played         []domain.Card
	lastWinner     *string
	standings      map[string]PlayerStanding
}

func snapshotOf(g *Game) simSnapshot {
	g.mu.Lock()
	defer g.mu.Unlock()
	standings := maps.Clone(g.standings)
	for id, standing := range standings {
		standing.Rounds = slices.Clone(standing.Rounds)
		standings[id] = standing
	}
	trick := g.currentTrick
	trick.Plays = slices.Clone(trick.Plays)
	return simSnapshot{
		closed: g.closed, phase: g.phase, hostID: g.hostID, seats: g.seats, noMatchingBids: g.noMatchingBids,
		players: slices.Clone(g.players), connected: maps.Clone(g.connected), ready: maps.Clone(g.ready),
		dealerIndex: g.dealerIndex, roundNumber: g.roundNumber, trumpCard: g.trumpCard, trumpSuit: g.trumpSuit,
		hands: maps.Clone(g.hands), turnOrder: slices.Clone(g.turnOrder), turnPointer: g.turnPointer,
		trick: trick, history: slices.Clone(g.trickHistory), played: slices.Clone(g.playedThisRound),
		lastWinner: g.lastTrickWinnerID, standings: standings,
	}
}

func (s simSnapshot) seatIDs() []string {
	ids := make([]string, len(s.players))
	for i, player := range s.players {
		ids[i] = player.ID
	}
	return ids
}

func (s simSnapshot) seatFrom(start, offset int) string {
	return s.players[(start+offset)%len(s.players)].ID
}

func (s simSnapshot) roundTricks() []domain.Trick {
	tricks := slices.Clone(s.history)
	if s.phase == PhasePlaying && len(s.trick.Plays) > 0 {
		tricks = append(tricks, s.trick)
	}
	return tricks
}

func (s simSnapshot) scoredRounds() int {
	if s.phase == PhaseRoundScored || s.phase == PhaseFinished {
		return s.roundNumber
	}
	return max(s.roundNumber-1, 0)
}

func (s simSnapshot) leaderOfCurrentTrick() int {
	leader := (s.dealerIndex + 1) % len(s.players)
	for _, trick := range s.history {
		leader = slices.Index(s.seatIDs(), simTrickWinner(trick.Plays, s.trumpSuit))
	}
	return leader
}

func (s simSnapshot) expectedTurn() string {
	switch s.phase {
	case PhaseChoosingTrump:
		return s.seatFrom(s.dealerIndex, 0)
	case PhaseBidding:
		placed := 0
		for _, standing := range s.standings {
			if standing.Bid != nil {
				placed++
			}
		}
		return s.seatFrom(s.dealerIndex+1, placed)
	case PhasePlaying:
		return s.seatFrom(s.leaderOfCurrentTrick(), len(s.trick.Plays))
	}
	return ""
}

func (s simSnapshot) violation() error {
	if s.closed || s.gone {
		return nil
	}
	if i := slices.IndexFunc(s.players, func(p domain.Player) bool { return p.ID == s.hostID && !p.Bot }); i < 0 {
		return fmt.Errorf("host %q is not a seated human", s.hostID)
	}
	ids := s.seatIDs()
	if len(ids) > s.seats || len(ids) != len(s.connected) || len(ids) != len(s.standings) {
		return fmt.Errorf("%d players, %d connection flags, %d standings, %d seats", len(ids), len(s.connected), len(s.standings), s.seats)
	}
	if sorted := slices.Compact(slices.Sorted(slices.Values(ids))); len(sorted) != len(ids) {
		return fmt.Errorf("a player is seated twice in %v", ids)
	}
	if s.phase == PhaseLobby {
		return nil
	}
	return errors.Join(s.cardViolation(), s.trickViolation(), s.turnViolation(), s.trumpViolation(), s.bidViolation(), s.scoreViolation())
}

var simDeckIDs = func() map[string]bool {
	ids := map[string]bool{}
	for _, card := range domain.CreateDeck() {
		ids[card.ID] = true
	}
	return ids
}()

func (s simSnapshot) cardViolation() error {
	n, r := len(s.players), s.roundNumber
	var cards []domain.Card
	for _, hand := range s.hands {
		cards = append(cards, hand...)
	}
	inHands := len(cards)
	cards = append(cards, s.played...)
	if s.trumpCard != nil {
		cards = append(cards, *s.trumpCard)
	}
	seen := map[string]bool{}
	for _, card := range cards {
		if !simDeckIDs[card.ID] || seen[card.ID] {
			return fmt.Errorf("card %q is unknown or in two places", card.ID)
		}
		seen[card.ID] = true
	}
	if inHands+len(s.played) != n*r {
		return fmt.Errorf("%d cards in hands and %d played, %d dealt", inHands, len(s.played), n*r)
	}
	if (s.trumpCard == nil) != (n*r == domain.DeckSize) {
		return fmt.Errorf("flipped card present=%v with %d of %d cards dealt", s.trumpCard != nil, n*r, domain.DeckSize)
	}
	var inTricks []domain.Card
	playedBy := map[string]int{}
	for _, trick := range s.roundTricks() {
		for _, play := range trick.Plays {
			inTricks = append(inTricks, play.Card)
			playedBy[play.PlayerID]++
		}
	}
	if !slices.Equal(inTricks, s.played) {
		return errors.New("cards played this round differ from the cards in the tricks")
	}
	for _, id := range s.seatIDs() {
		if len(s.hands[id]) != r-playedBy[id] {
			return fmt.Errorf("%s holds %d cards after playing %d in round %d", id, len(s.hands[id]), playedBy[id], r)
		}
	}
	return nil
}

func (s simSnapshot) trickViolation() error {
	leader, wins := (s.dealerIndex+1)%len(s.players), map[string]int{}
	remaining := map[string][]domain.Card{}
	for id, hand := range s.hands {
		remaining[id] = slices.Clone(hand)
	}
	for _, trick := range s.roundTricks() {
		for _, play := range trick.Plays {
			remaining[play.PlayerID] = append(remaining[play.PlayerID], play.Card)
		}
	}
	for k, trick := range s.roundTricks() {
		for i, play := range trick.Plays {
			if want := s.seatFrom(leader, i); play.PlayerID != want {
				return fmt.Errorf("trick %d play %d by %s, want %s", k, i, play.PlayerID, want)
			}
			hand := remaining[play.PlayerID]
			if !simLegal(hand, simLedSuit(trick.Plays[:i]), play.Card) {
				return fmt.Errorf("trick %d: %s played %s from %v", k, play.PlayerID, play.Card.ID, hand)
			}
			remaining[play.PlayerID] = domain.RemoveCard(hand, play.Card.ID)
		}
		if k < len(s.history) {
			if len(trick.Plays) != len(s.players) {
				return fmt.Errorf("completed trick %d has %d plays", k, len(trick.Plays))
			}
			winner := simTrickWinner(trick.Plays, s.trumpSuit)
			wins[winner]++
			leader = slices.Index(s.seatIDs(), winner)
		}
	}
	for id, standing := range s.standings {
		if standing.TricksWon != wins[id] {
			return fmt.Errorf("%s has %d tricks won, the tricks say %d", id, standing.TricksWon, wins[id])
		}
	}
	lastWinner := ""
	if len(s.history) > 0 {
		lastWinner = simTrickWinner(s.history[len(s.history)-1].Plays, s.trumpSuit)
	}
	if got := derefOrEmpty(s.lastWinner); got != lastWinner {
		return fmt.Errorf("last trick winner %q, want %q", got, lastWinner)
	}
	return nil
}

func derefOrEmpty(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}

func (s simSnapshot) turnViolation() error {
	n := len(s.players)
	if want := (s.roundNumber - 1) % n; s.dealerIndex != want {
		return fmt.Errorf("dealer seat %d in round %d, want %d", s.dealerIndex, s.roundNumber, want)
	}
	if s.phase == PhaseBidding || s.phase == PhasePlaying {
		if s.turnPointer >= len(s.turnOrder) || s.turnOrder[s.turnPointer] != s.expectedTurn() {
			return fmt.Errorf("%s turn pointer %d of %v, want %s", s.phase, s.turnPointer, s.turnOrder, s.expectedTurn())
		}
	}
	return nil
}

func (s simSnapshot) trumpViolation() error {
	switch {
	case s.trumpCard == nil || s.trumpCard.Kind == domain.Joker:
		if s.trumpSuit != nil {
			return fmt.Errorf("trump suit %s with no trump card", *s.trumpSuit)
		}
	case s.trumpCard.Kind == domain.Standard:
		if s.trumpSuit == nil || *s.trumpSuit != s.trumpCard.Suit {
			return fmt.Errorf("trump suit %v, flipped %s", s.trumpSuit, s.trumpCard.ID)
		}
	case s.phase == PhaseChoosingTrump:
		if s.trumpSuit != nil {
			return fmt.Errorf("trump suit %s set before the dealer chose", *s.trumpSuit)
		}
	case s.trumpSuit == nil || !s.trumpSuit.Valid():
		return errors.New("the dealer's trump choice is missing")
	}
	return nil
}

func (s simSnapshot) bidViolation() error {
	placed, total := 0, 0
	for i := range s.players {
		standing := s.standings[s.seatFrom(s.dealerIndex+1, i)]
		if standing.Bid == nil {
			continue
		}
		if placed != i {
			return errors.New("bids are not a prefix of the bidding order")
		}
		if *standing.Bid < 0 || *standing.Bid > s.roundNumber {
			return fmt.Errorf("bid %d in round %d", *standing.Bid, s.roundNumber)
		}
		placed++
		total += *standing.Bid
	}
	allBid := placed == len(s.players)
	if biddingOpen := s.phase == PhaseChoosingTrump || s.phase == PhaseBidding; allBid == biddingOpen {
		return fmt.Errorf("%d bids placed in %s", placed, s.phase)
	}
	if allBid && s.noMatchingBids && total == s.roundNumber {
		return fmt.Errorf("bids total %d, the number of tricks", total)
	}
	return nil
}

func (s simSnapshot) scoreViolation() error {
	if finished, last := s.phase == PhaseFinished, s.roundNumber == domain.DeckSize/len(s.players); finished && !last {
		return fmt.Errorf("finished after round %d of %d", s.roundNumber, domain.DeckSize/len(s.players))
	}
	for id, standing := range s.standings {
		if len(standing.Rounds) != s.scoredRounds() {
			return fmt.Errorf("%s has %d scored rounds, want %d", id, len(standing.Rounds), s.scoredRounds())
		}
		sum := 0
		for _, result := range standing.Rounds {
			sum += result.Points
		}
		if sum != standing.Score {
			return fmt.Errorf("%s score %d, rounds sum to %d", id, standing.Score, sum)
		}
	}
	for i := range s.scoredRounds() {
		tricks := 0
		for id, standing := range s.standings {
			result := standing.Rounds[i]
			if want := simRoundPoints(result.Bid, result.TricksWon); result.Points != want {
				return fmt.Errorf("%s round %d: bid %d won %d scored %d, want %d", id, i+1, result.Bid, result.TricksWon, result.Points, want)
			}
			tricks += result.TricksWon
		}
		if tricks != i+1 {
			return fmt.Errorf("round %d awarded %d tricks", i+1, tricks)
		}
	}
	return nil
}

func simRoundPoints(bid, won int) int {
	if bid == won {
		return 20 + 10*bid
	}
	return -10 * max(bid-won, won-bid)
}

func simLedSuit(plays []domain.TrickPlay) *domain.Suit {
	for _, play := range plays {
		switch play.Card.Kind {
		case domain.Ace:
			return nil
		case domain.Standard:
			return &play.Card.Suit
		}
	}
	return nil
}

func simLegal(hand []domain.Card, led *domain.Suit, card domain.Card) bool {
	if led == nil || card.Kind != domain.Standard {
		return true
	}
	if card.Suit == *led {
		return true
	}
	return !slices.ContainsFunc(hand, func(c domain.Card) bool { return c.Kind == domain.Standard && c.Suit == *led })
}

func simTrickWinner(plays []domain.TrickPlay, trump *domain.Suit) string {
	var led *domain.Suit
	for _, play := range plays {
		if play.Card.Kind == domain.Standard {
			led = &play.Card.Suit
			break
		}
	}
	strength := func(card domain.Card) int {
		switch {
		case card.Kind == domain.Ace:
			return 1000
		case card.Kind == domain.Joker:
			return 0
		case trump != nil && card.Suit == *trump:
			return 300 + card.Rank
		case card.Suit == *led:
			return 200 + card.Rank
		}
		return 100 + card.Rank
	}
	best := plays[0]
	for _, play := range plays[1:] {
		if strength(play.Card) > strength(best.Card) {
			best = play
		}
	}
	return best.PlayerID
}
