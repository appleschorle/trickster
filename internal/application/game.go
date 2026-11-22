package application

import (
	"errors"
	"fmt"
	"sync"
	"time"

	"trickster-backend/internal/domain"
)

const roundScoredPause = 2500 * time.Millisecond

type Game struct {
	mu sync.Mutex

	id        string
	publisher Publisher
	hostID    string
	closed    bool

	players   []domain.Player
	hands     map[string][]domain.Card
	standings map[string]PlayerStanding

	roundNumber int
	dealerIndex int
	trumpSuit   *domain.Suit
	phase       GamePhase

	turnOrder   []string
	turnPointer int

	currentTrick      domain.Trick
	lastTrickWinnerID *string

	roundTimer *time.Timer
}

func NewGame(id, hostID string, publisher Publisher) *Game {
	return &Game{
		id:           id,
		publisher:    publisher,
		hostID:       hostID,
		hands:        map[string][]domain.Card{},
		standings:    map[string]PlayerStanding{},
		phase:        PhaseLobby,
		currentTrick: domain.EmptyTrick(),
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
	g.emitAllLocked()
	return nil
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

	g.dealerIndex = len(g.players) - 1
	g.roundNumber = 0
	g.startNextRoundLocked()
	return nil
}

// Leave removes a player who disconnects while the table is still in the
// lobby, handing the host role to the next player if needed. It reports
// whether the table is now empty (and closed to further joins). Players
// who drop mid-game are kept so the round state stays consistent.
func (g *Game) Leave(playerID string) (empty bool) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.phase != PhaseLobby {
		return false
	}

	remaining := g.players[:0]
	for _, player := range g.players {
		if player.ID != playerID {
			remaining = append(remaining, player)
		}
	}
	g.players = remaining
	delete(g.standings, playerID)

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

func (g *Game) startNextRoundLocked() {
	g.roundNumber++
	if g.roundNumber > domain.MaxRounds(len(g.players)) {
		g.phase = PhaseFinished
		g.emitAllLocked()
		return
	}

	g.dealerIndex = (g.dealerIndex + 1) % len(g.players)
	deck := domain.Shuffle(domain.CreateDeck())
	dealt := domain.DealRound(deck, g.players, g.roundNumber)
	g.hands = dealt.Hands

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
		g.currentTrick = domain.EmptyTrick()

		if g.handsExhaustedLocked() {
			g.finishRoundLocked()
			g.emitAllLocked()
			return
		}

		g.turnOrder = g.rotateFromLocked(winnerID)
		g.turnPointer = 0
	}

	g.emitAllLocked()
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
	g.roundTimer = time.AfterFunc(roundScoredPause, func() {
		g.mu.Lock()
		defer g.mu.Unlock()
		g.startNextRoundLocked()
	})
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

	return View{
		GameID:            g.id,
		SelfPlayerID:      selfPlayerID,
		HostPlayerID:      g.hostID,
		CanStart:          g.phase == PhaseLobby && selfPlayerID == g.hostID && len(g.players) >= domain.MinPlayers,
		Phase:             g.phase,
		Players:           append([]domain.Player{}, g.players...),
		Standings:         standings,
		RoundNumber:       g.roundNumber,
		TrumpSuit:         g.trumpSuit,
		TurnPlayerID:      g.currentTurnPlayerIDLocked(),
		DealerPlayerID:    dealerPlayerID,
		Hand:              append([]domain.Card{}, hand...),
		LegalCardIDs:      legalCardIDs,
		CurrentTrick:      g.currentTrick,
		LastTrickWinnerID: g.lastTrickWinnerID,
	}
}

func (g *Game) emitAllLocked() {
	for _, player := range g.players {
		g.publisher.PublishState(player.ID, g.buildViewLocked(player.ID))
	}
}
