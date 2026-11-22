package application

import (
	"errors"
	"fmt"
	"sync"
	"time"

	"trickster-backend/internal/domain"
)

const (
	// trickCompletePause keeps a finished trick on the table so everyone
	// can see who won it before it is cleared.
	trickCompletePause = 2500 * time.Millisecond
	roundScoredPause   = 2500 * time.Millisecond
)

type Game struct {
	mu sync.Mutex

	id        string
	publisher Publisher
	hostID    string
	closed    bool

	players   []domain.Player
	connected map[string]bool
	// disconnectedAt identifies each player's current disconnect, so a
	// delayed cleanup can tell whether they have since come back.
	disconnectedAt map[string]time.Time
	hands          map[string][]domain.Card
	standings      map[string]PlayerStanding

	roundNumber int
	dealerIndex int
	// trumpCard is the card flipped after dealing (nil in the last round,
	// when the deck is used up). It is never in anyone's hand.
	trumpCard *domain.Card
	trumpSuit *domain.Suit
	phase     GamePhase

	turnOrder   []string
	turnPointer int

	currentTrick      domain.Trick
	lastTrickWinnerID *string

	// pending is the scheduled transition out of a pause (trick-complete or
	// round-scored).
	pending *time.Timer
}

func NewGame(id, hostID string, publisher Publisher) *Game {
	return &Game{
		id:             id,
		publisher:      publisher,
		hostID:         hostID,
		connected:      map[string]bool{},
		disconnectedAt: map[string]time.Time{},
		hands:          map[string][]domain.Card{},
		standings:      map[string]PlayerStanding{},
		phase:          PhaseLobby,
		currentTrick:   domain.EmptyTrick(),
	}
}

func (g *Game) Join(playerID, playerName string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed {
		return errNoSuchTable
	}
	if g.phase != PhaseLobby {
		return errors.New("game has already started")
	}
	if len(g.players) >= domain.MaxPlayers {
		return errors.New("table is full")
	}

	g.players = append(g.players, domain.Player{ID: playerID, Name: playerName})
	g.standings[playerID] = PlayerStanding{PlayerID: playerID}
	g.connected[playerID] = true
	g.emitAllLocked()
	return nil
}

// Reconnect marks a seated player as present again and re-sends everyone's
// state, which is how a returning player gets back up to date.
func (g *Game) Reconnect(playerID string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed || !g.hasPlayerLocked(playerID) {
		return errNotSeated
	}
	g.connected[playerID] = true
	delete(g.disconnectedAt, playerID)
	g.emitAllLocked()
	return nil
}

// Disconnect marks a seated player as gone without giving up their seat.
// It returns when it happened, which identifies this disconnect to
// RemoveIfStillDisconnected, and whether the table is still in the lobby.
func (g *Game) Disconnect(playerID string) (at time.Time, inLobby bool) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed || !g.hasPlayerLocked(playerID) {
		return time.Time{}, false
	}
	at = time.Now()
	g.connected[playerID] = false
	g.disconnectedAt[playerID] = at
	g.emitAllLocked()
	return at, g.phase == PhaseLobby
}

// RemoveIfStillDisconnected drops a lobby player whose disconnect at time
// `at` was never followed by a reconnect. It reports whether the table is
// now empty.
func (g *Game) RemoveIfStillDisconnected(playerID string, at time.Time) (empty bool) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed || g.phase != PhaseLobby || g.connected[playerID] || !g.disconnectedAt[playerID].Equal(at) {
		return false
	}
	return g.removeLocked(playerID)
}

// Abandoned reports whether every player has been disconnected for at
// least idleFor.
func (g *Game) Abandoned(idleFor time.Duration) bool {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed {
		return true
	}
	var latest time.Time
	for _, player := range g.players {
		if g.connected[player.ID] {
			return false
		}
		if at := g.disconnectedAt[player.ID]; at.After(latest) {
			latest = at
		}
	}
	return time.Since(latest) >= idleFor
}

// Close shuts the table down: no further joins, and no pending round
// transition fires.
func (g *Game) Close() {
	g.mu.Lock()
	defer g.mu.Unlock()

	g.closed = true
	if g.pending != nil {
		g.pending.Stop()
	}
}

func (g *Game) Start(playerID string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.phase != PhaseLobby {
		return errors.New("game has already started")
	}
	if playerID != g.hostID {
		return errors.New("only the host can start the game")
	}
	if len(g.players) < domain.MinPlayers {
		return fmt.Errorf("need at least %d players to start", domain.MinPlayers)
	}
	if !g.allConnectedLocked() {
		return errors.New("waiting for everyone to reconnect")
	}

	g.dealerIndex = len(g.players) - 1
	g.roundNumber = 0
	g.startNextRoundLocked()
	return nil
}

// Leave is a player deliberately giving up their seat. In the lobby they
// are removed (handing off the host role if needed); mid-game their seat is
// kept, marked disconnected, so the round state stays consistent. It
// reports whether the table is now empty.
func (g *Game) Leave(playerID string) (empty bool) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed || !g.hasPlayerLocked(playerID) {
		return false
	}
	if g.phase == PhaseLobby {
		return g.removeLocked(playerID)
	}
	g.connected[playerID] = false
	g.disconnectedAt[playerID] = time.Now()
	g.emitAllLocked()
	return false
}

func (g *Game) removeLocked(playerID string) (empty bool) {
	remaining := g.players[:0]
	for _, player := range g.players {
		if player.ID != playerID {
			remaining = append(remaining, player)
		}
	}
	g.players = remaining
	delete(g.standings, playerID)
	delete(g.connected, playerID)
	delete(g.disconnectedAt, playerID)

	if len(g.players) == 0 {
		g.closed = true
		return true
	}
	if g.hostID == playerID {
		g.hostID = g.players[0].ID
	}
	g.emitAllLocked()
	return false
}

func (g *Game) ChooseTrump(playerID string, suit domain.Suit) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.phase != PhaseChoosingTrump {
		return errors.New("trump is not being chosen right now")
	}
	if g.players[g.dealerIndex].ID != playerID {
		return errors.New("only the dealer may choose trump")
	}
	if !suit.Valid() {
		return errors.New("not a valid suit")
	}

	g.trumpSuit = &suit
	g.startBiddingLocked()
	return nil
}

func (g *Game) PlaceBid(playerID string, bid int) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.phase != PhaseBidding {
		return errors.New("bidding is not open right now")
	}
	if g.turnPointer >= len(g.turnOrder) || g.turnOrder[g.turnPointer] != playerID {
		return errors.New("it is not your turn to bid")
	}
	if bid < 0 || bid > g.roundNumber {
		return fmt.Errorf("bid must be between 0 and %d", g.roundNumber)
	}

	standing := g.standings[playerID]
	standing.Bid = &bid
	g.standings[playerID] = standing

	g.turnPointer++
	if g.turnPointer >= len(g.turnOrder) {
		g.startPlayingLocked()
	} else {
		g.emitAllLocked()
	}
	return nil
}

func (g *Game) PlayCard(playerID string, cardID string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.phase != PhasePlaying {
		return errors.New("play is not open right now")
	}
	if g.turnPointer >= len(g.turnOrder) || g.turnOrder[g.turnPointer] != playerID {
		return errors.New("it is not your turn to play")
	}

	hand := g.hands[playerID]
	index := -1
	for i, card := range hand {
		if card.ID == cardID {
			index = i
			break
		}
	}
	if index == -1 {
		return errors.New("that card is not in your hand")
	}

	card := hand[index]
	if !domain.IsCardLegalToPlay(hand, g.currentTrick.LeadSuit, card) {
		return errors.New("that card is not legal to play right now")
	}

	g.applyCardPlayLocked(playerID, card)
	return nil
}

func (g *Game) hasPlayerLocked(playerID string) bool {
	for _, player := range g.players {
		if player.ID == playerID {
			return true
		}
	}
	return false
}

func (g *Game) allConnectedLocked() bool {
	for _, player := range g.players {
		if !g.connected[player.ID] {
			return false
		}
	}
	return true
}

func (g *Game) startNextRoundLocked() {
	if g.roundNumber >= domain.MaxRounds(len(g.players)) {
		g.phase = PhaseFinished
		g.emitAllLocked()
		return
	}
	g.roundNumber++

	g.dealerIndex = (g.dealerIndex + 1) % len(g.players)
	deck := domain.Shuffle(domain.CreateDeck())
	dealt := domain.DealRound(deck, g.players, g.roundNumber)
	g.hands = dealt.Hands
	g.trumpCard = dealt.FlippedCard

	for _, player := range g.players {
		standing := g.standings[player.ID]
		standing.Bid = nil
		standing.TricksWon = 0
		g.standings[player.ID] = standing
	}

	g.lastTrickWinnerID = nil
	g.currentTrick = domain.EmptyTrick()
	firstToAct := g.players[(g.dealerIndex+1)%len(g.players)].ID
	g.turnOrder = g.rotateFromLocked(firstToAct)
	g.turnPointer = 0

	trump := domain.ResolveTrumpFromFlip(dealt.FlippedCard)
	switch trump.Type {
	case domain.TrumpFixed:
		suit := trump.Suit
		g.trumpSuit = &suit
		g.startBiddingLocked()
	case domain.TrumpNone:
		g.trumpSuit = nil
		g.startBiddingLocked()
	case domain.TrumpDealerChoice:
		g.phase = PhaseChoosingTrump
		g.emitAllLocked()
	}
}

func (g *Game) startBiddingLocked() {
	g.phase = PhaseBidding
	g.turnPointer = 0
	g.emitAllLocked()
}

func (g *Game) startPlayingLocked() {
	g.phase = PhasePlaying
	g.turnPointer = 0
	g.emitAllLocked()
}

func (g *Game) applyCardPlayLocked(playerID string, card domain.Card) {
	hand := g.hands[playerID]
	remaining := make([]domain.Card, 0, len(hand)-1)
	for _, c := range hand {
		if c.ID != card.ID {
			remaining = append(remaining, c)
		}
	}
	g.hands[playerID] = remaining

	if g.currentTrick.LeadSuit == nil && card.Kind == domain.Standard {
		suit := card.Suit
		g.currentTrick.LeadSuit = &suit
	}
	g.currentTrick.Plays = append(g.currentTrick.Plays, domain.TrickPlay{PlayerID: playerID, Card: card})
	g.turnPointer++

	if len(g.currentTrick.Plays) == len(g.players) {
		winnerID, _ := domain.DetermineTrickWinner(g.currentTrick, g.trumpSuit)
		standing := g.standings[winnerID]
		standing.TricksWon++
		g.standings[winnerID] = standing
		g.lastTrickWinnerID = &winnerID

		// Leave the completed trick on the table for a moment; nobody can
		// act until it is cleared.
		g.phase = PhaseTrickComplete
		g.scheduleLocked(trickCompletePause, func() { g.clearTrickLocked(winnerID) })
	}

	g.emitAllLocked()
}

func (g *Game) clearTrickLocked(winnerID string) {
	g.currentTrick = domain.EmptyTrick()
	if g.handsExhaustedLocked() {
		g.finishRoundLocked()
		g.emitAllLocked()
		return
	}
	g.phase = PhasePlaying
	g.turnOrder = g.rotateFromLocked(winnerID)
	g.turnPointer = 0
	g.emitAllLocked()
}

// scheduleLocked runs next (under the game lock) after a pause, unless the
// table has been closed in the meantime.
func (g *Game) scheduleLocked(pause time.Duration, next func()) {
	g.pending = time.AfterFunc(pause, func() {
		g.mu.Lock()
		defer g.mu.Unlock()
		if g.closed {
			return
		}
		next()
	})
}

func (g *Game) handsExhaustedLocked() bool {
	for _, hand := range g.hands {
		if len(hand) > 0 {
			return false
		}
	}
	return true
}

func (g *Game) finishRoundLocked() {
	for _, player := range g.players {
		standing := g.standings[player.ID]
		bid := 0
		if standing.Bid != nil {
			bid = *standing.Bid
		}
		standing.Score += domain.CalculateRoundScore(bid, standing.TricksWon)
		g.standings[player.ID] = standing
	}

	g.phase = PhaseRoundScored
	g.scheduleLocked(roundScoredPause, g.startNextRoundLocked)
}

func (g *Game) rotateFromLocked(playerID string) []string {
	count := len(g.players)
	startIndex := 0
	for i, player := range g.players {
		if player.ID == playerID {
			startIndex = i
			break
		}
	}

	order := make([]string, count)
	for i := 0; i < count; i++ {
		order[i] = g.players[(startIndex+i)%count].ID
	}
	return order
}

func (g *Game) currentTurnPlayerIDLocked() *string {
	if g.phase == PhaseBidding || g.phase == PhasePlaying {
		if g.turnPointer < len(g.turnOrder) {
			id := g.turnOrder[g.turnPointer]
			return &id
		}
		return nil
	}
	if g.phase == PhaseChoosingTrump {
		id := g.players[g.dealerIndex].ID
		return &id
	}
	return nil
}

func (g *Game) buildViewLocked(selfPlayerID string) View {
	var dealerPlayerID *string
	if len(g.players) > 0 && g.phase != PhaseLobby {
		id := g.players[g.dealerIndex].ID
		dealerPlayerID = &id
	}

	standings := make(map[string]PlayerStanding, len(g.standings))
	for id, standing := range g.standings {
		standings[id] = standing
	}

	hand := g.hands[selfPlayerID]
	legalCards := domain.LegalCardsToPlay(hand, g.currentTrick.LeadSuit)
	legalCardIDs := make([]string, len(legalCards))
	for i, card := range legalCards {
		legalCardIDs[i] = card.ID
	}

	// The card currently taking the trick (or, during the pause, the card
	// that took it).
	var winningCardID *string
	if len(g.currentTrick.Plays) > 0 {
		if winnerID, err := domain.DetermineTrickWinner(g.currentTrick, g.trumpSuit); err == nil {
			for _, play := range g.currentTrick.Plays {
				if play.PlayerID == winnerID {
					id := play.Card.ID
					winningCardID = &id
					break
				}
			}
		}
	}

	totalRounds := 0
	if len(g.players) > 0 {
		totalRounds = domain.MaxRounds(len(g.players))
	}

	players := make([]PlayerView, len(g.players))
	for i, player := range g.players {
		players[i] = PlayerView{ID: player.ID, Name: player.Name, Connected: g.connected[player.ID]}
	}

	return View{
		GameID:       g.id,
		SelfPlayerID: selfPlayerID,
		HostPlayerID: g.hostID,
		CanStart: g.phase == PhaseLobby && selfPlayerID == g.hostID &&
			len(g.players) >= domain.MinPlayers && g.allConnectedLocked(),
		Phase:             g.phase,
		Players:           players,
		Standings:         standings,
		MinPlayers:        domain.MinPlayers,
		MaxPlayers:        domain.MaxPlayers,
		RoundNumber:       g.roundNumber,
		TotalRounds:       totalRounds,
		TrumpCard:         g.trumpCard,
		TrumpSuit:         g.trumpSuit,
		TurnPlayerID:      g.currentTurnPlayerIDLocked(),
		DealerPlayerID:    dealerPlayerID,
		Hand:              append([]domain.Card{}, hand...),
		LegalCardIDs:      legalCardIDs,
		CurrentTrick:      g.currentTrick,
		WinningCardID:     winningCardID,
		LastTrickWinnerID: g.lastTrickWinnerID,
	}
}

func (g *Game) emitAllLocked() {
	for _, player := range g.players {
		g.publisher.PublishState(player.ID, g.buildViewLocked(player.ID))
	}
}
