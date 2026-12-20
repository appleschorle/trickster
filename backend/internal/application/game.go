package application

import (
	"errors"
	"fmt"
	"slices"
	"sync"
	"time"

	"trickster-backend/internal/bot"
	"trickster-backend/internal/domain"
)

const (
	trickCompletePause = 2500 * time.Millisecond
	roundScoredPause   = 2500 * time.Millisecond
	botThinkTime       = 900 * time.Millisecond
)

type Game struct {
	mu sync.Mutex

	id        string
	publisher Publisher
	clock     Clock
	hostID    string
	seats     int
	closed    bool

	noMatchingBids bool

	players        []domain.Player
	connected      map[string]bool
	ready          map[string]bool
	disconnectedAt map[string]time.Time
	hands          map[string][]domain.Card
	standings      map[string]PlayerStanding

	roundNumber int
	dealerIndex int
	trumpCard   *domain.Card
	trumpSuit   *domain.Suit
	phase       GamePhase

	turnOrder   []string
	turnPointer int

	currentTrick      domain.Trick
	lastTrickWinnerID *string
	playedThisRound   []domain.Card
	trickHistory      []domain.Trick

	pending  Timer
	botTimer Timer

	reactions   map[string]reactionBucket
	reactionSeq int
}

func NewGame(id, hostID string, seats int, noMatchingBids bool, publisher Publisher, clock Clock) *Game {
	return &Game{
		id:             id,
		publisher:      publisher,
		clock:          clock,
		hostID:         hostID,
		seats:          seats,
		noMatchingBids: noMatchingBids,
		connected:      map[string]bool{},
		ready:          map[string]bool{},
		disconnectedAt: map[string]time.Time{},
		hands:          map[string][]domain.Card{},
		standings:      map[string]PlayerStanding{},
		reactions:      map[string]reactionBucket{},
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
	if len(g.players) >= g.seats {
		return errors.New("table is full")
	}

	g.seatLocked(domain.Player{ID: playerID, Name: playerName})
	return nil
}

func (g *Game) AddBot(requesterID string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if err := g.checkHostInLobbyLocked(requesterID, "add or remove bots"); err != nil {
		return err
	}
	if len(g.players) >= g.seats {
		return errors.New("table is full")
	}

	g.seatLocked(domain.Player{ID: newBotID(), Name: g.nextBotNameLocked(), Bot: true})
	return nil
}

func (g *Game) RemoveBot(requesterID, botID string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if err := g.checkHostInLobbyLocked(requesterID, "add or remove bots"); err != nil {
		return err
	}
	for _, player := range g.players {
		if player.ID == botID && player.Bot {
			g.removeLocked(botID)
			return nil
		}
	}
	return errors.New("no such bot at this table")
}

func (g *Game) MoveSeat(requesterID, playerID string, toIndex int) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if err := g.checkHostInLobbyLocked(requesterID, "change the seating"); err != nil {
		return err
	}
	players, err := domain.MoveSeat(g.players, playerID, toIndex)
	if err != nil {
		return err
	}
	g.players = players
	g.emitAllLocked()
	return nil
}

func (g *Game) ShuffleSeats(requesterID string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if err := g.checkHostInLobbyLocked(requesterID, "change the seating"); err != nil {
		return err
	}
	g.players = domain.ShuffleSeats(g.players)
	g.emitAllLocked()
	return nil
}

func (g *Game) SetReady(playerID string, ready bool) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed || !g.hasPlayerLocked(playerID) {
		return errNotSeated
	}
	if g.phase != PhaseLobby {
		return errors.New("game has already started")
	}
	if playerID == g.hostID {
		return errors.New("the host is ready by starting the game")
	}
	g.ready[playerID] = ready
	g.emitAllLocked()
	return nil
}

func (g *Game) isReadyLocked(player domain.Player) bool {
	return player.Bot || player.ID == g.hostID || g.ready[player.ID]
}

func (g *Game) allReadyLocked() bool {
	for _, player := range g.players {
		if !g.isReadyLocked(player) {
			return false
		}
	}
	return true
}

func (g *Game) checkHostInLobbyLocked(requesterID, action string) error {
	if g.closed {
		return errNoSuchTable
	}
	if requesterID != g.hostID {
		return errors.New("only the host can " + action)
	}
	if g.phase != PhaseLobby {
		return errors.New("game has already started")
	}
	return nil
}

func (g *Game) seatLocked(player domain.Player) {
	g.players = append(g.players, player)
	g.standings[player.ID] = PlayerStanding{PlayerID: player.ID}
	g.connected[player.ID] = true
	g.emitAllLocked()
}

func (g *Game) nextBotNameLocked() string {
	taken := map[string]bool{}
	for _, player := range g.players {
		taken[player.Name] = true
	}
	return randomBotName(taken)
}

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

func (g *Game) Disconnect(playerID string) (at time.Time, inLobby bool) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed || !g.hasPlayerLocked(playerID) {
		return time.Time{}, false
	}
	at = g.clock.Now()
	g.connected[playerID] = false
	g.disconnectedAt[playerID] = at
	g.emitAllLocked()
	return at, g.phase == PhaseLobby
}

func (g *Game) RemoveIfStillDisconnected(playerID string, at time.Time) (removed, empty bool) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed || g.phase != PhaseLobby || g.connected[playerID] || !g.disconnectedAt[playerID].Equal(at) {
		return false, false
	}
	return true, g.removeLocked(playerID)
}

func (g *Game) HumanIDs() []string {
	g.mu.Lock()
	defer g.mu.Unlock()

	var ids []string
	for _, player := range g.players {
		if !player.Bot {
			ids = append(ids, player.ID)
		}
	}
	return ids
}

func (g *Game) Abandoned(idleFor time.Duration) bool {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed {
		return true
	}
	var latest time.Time
	for _, player := range g.players {
		if player.Bot {
			continue
		}
		if g.connected[player.ID] {
			return false
		}
		if at := g.disconnectedAt[player.ID]; at.After(latest) {
			latest = at
		}
	}
	return g.clock.Now().Sub(latest) >= idleFor
}

func (g *Game) Close() {
	g.mu.Lock()
	defer g.mu.Unlock()

	g.closed = true
	if g.pending != nil {
		g.pending.Stop()
	}
	if g.botTimer != nil {
		g.botTimer.Stop()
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
	if !g.allReadyLocked() {
		return errors.New("waiting for everyone to get ready")
	}

	g.dealerIndex = len(g.players) - 1
	g.roundNumber = 0
	g.startNextRoundLocked()
	return nil
}

func (g *Game) Cancel(requesterID string) ([]string, error) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed {
		return nil, errNoSuchTable
	}
	if g.phase == PhaseLobby {
		return nil, errors.New("the game hasn't started - leave the table instead")
	}
	if !g.canCancelLocked(requesterID) {
		return nil, errors.New("only the host can cancel the game")
	}

	g.closed = true
	if g.pending != nil {
		g.pending.Stop()
	}
	if g.botTimer != nil {
		g.botTimer.Stop()
	}

	var humans []string
	for _, player := range g.players {
		if !player.Bot {
			humans = append(humans, player.ID)
		}
	}
	return humans, nil
}

func (g *Game) canCancelLocked(playerID string) bool {
	if g.phase == PhaseLobby || !g.hasPlayerLocked(playerID) {
		return false
	}
	return playerID == g.hostID || !g.connected[g.hostID]
}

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
	g.disconnectedAt[playerID] = g.clock.Now()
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
	delete(g.ready, playerID)
	delete(g.disconnectedAt, playerID)

	firstHuman := ""
	for _, player := range g.players {
		if !player.Bot {
			firstHuman = player.ID
			break
		}
	}
	if firstHuman == "" {
		g.closed = true
		return true
	}
	if g.hostID == playerID {
		g.hostID = firstHuman
	}
	g.emitAllLocked()
	return false
}

func (g *Game) ChooseTrump(playerID string, suit domain.Suit) error {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.chooseTrumpLocked(playerID, suit)
}

func (g *Game) chooseTrumpLocked(playerID string, suit domain.Suit) error {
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
	return g.placeBidLocked(playerID, bid)
}

func (g *Game) placeBidLocked(playerID string, bid int) error {
	if g.phase != PhaseBidding {
		return errors.New("bidding is not open right now")
	}
	if g.turnPointer >= len(g.turnOrder) || g.turnOrder[g.turnPointer] != playerID {
		return errors.New("it is not your turn to bid")
	}
	if bid < 0 || bid > g.roundNumber {
		return fmt.Errorf("bid must be between 0 and %d", g.roundNumber)
	}
	if forbidden, ok := g.forbiddenBidLocked(); ok && bid == forbidden {
		return fmt.Errorf("the last bid cannot make the total %d - bid anything but %d", g.roundNumber, forbidden)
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

func (g *Game) forbiddenBidLocked() (int, bool) {
	if !g.noMatchingBids || g.phase != PhaseBidding || g.turnPointer != len(g.turnOrder)-1 {
		return 0, false
	}
	others := 0
	for _, id := range g.turnOrder[:g.turnPointer] {
		if bid := g.standings[id].Bid; bid != nil {
			others += *bid
		}
	}
	return domain.ForbiddenLastBid(g.roundNumber, others)
}

func (g *Game) PlayCard(playerID string, cardID string) error {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.playCardLocked(playerID, cardID)
}

func (g *Game) playCardLocked(playerID string, cardID string) error {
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
	g.playedThisRound = nil
	g.trickHistory = nil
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

	g.currentTrick.Plays = append(g.currentTrick.Plays, domain.TrickPlay{PlayerID: playerID, Card: card})
	g.playedThisRound = append(g.playedThisRound, card)
	g.currentTrick.LeadSuit = domain.LeadSuitOf(g.currentTrick.Plays)
	g.turnPointer++

	if len(g.currentTrick.Plays) == len(g.players) {
		winnerID, _ := domain.DetermineTrickWinner(g.currentTrick, g.trumpSuit)
		standing := g.standings[winnerID]
		standing.TricksWon++
		g.standings[winnerID] = standing
		g.lastTrickWinnerID = &winnerID
		g.trickHistory = append(g.trickHistory, g.currentTrick)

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

func (g *Game) scheduleLocked(pause time.Duration, next func()) {
	g.pending = g.clock.AfterFunc(pause, func() {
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
		points := domain.CalculateRoundScore(bid, standing.TricksWon)
		standing.Score += points
		standing.Rounds = append(standing.Rounds, RoundResult{Bid: bid, TricksWon: standing.TricksWon, Points: points})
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
		standing.Rounds = slices.Clone(standing.Rounds)
		standings[id] = standing
	}

	var forbiddenBid *int
	if forbidden, ok := g.forbiddenBidLocked(); ok {
		forbiddenBid = &forbidden
	}

	hand := g.hands[selfPlayerID]
	legalCards := domain.LegalCardsToPlay(hand, g.currentTrick.LeadSuit)
	legalCardIDs := make([]string, len(legalCards))
	for i, card := range legalCards {
		legalCardIDs[i] = card.ID
	}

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
		players[i] = PlayerView{
			ID:        player.ID,
			Name:      player.Name,
			Connected: g.connected[player.ID],
			Bot:       player.Bot,
			Ready:     g.isReadyLocked(player),
		}
	}

	var unseen domain.UnseenSpecials
	if g.phase != PhaseLobby && g.phase != PhaseFinished {
		seen := append(append([]domain.Card{}, hand...), g.playedThisRound...)
		if g.trumpCard != nil {
			seen = append(seen, *g.trumpCard)
		}
		unseen = domain.CountUnseenSpecials(seen)
	}

	return View{
		GameID:       g.id,
		SelfPlayerID: selfPlayerID,
		HostPlayerID: g.hostID,
		CanStart: g.phase == PhaseLobby && selfPlayerID == g.hostID &&
			len(g.players) >= domain.MinPlayers && g.allConnectedLocked() && g.allReadyLocked(),
		CanCancel:         g.phase != PhaseFinished && g.canCancelLocked(selfPlayerID),
		Phase:             g.phase,
		Players:           players,
		Standings:         standings,
		MinPlayers:        domain.MinPlayers,
		MaxPlayers:        g.seats,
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
		Unseen:            unseen,
		NoMatchingBids:    g.noMatchingBids,
		ForbiddenBid:      forbiddenBid,
	}
}

func (g *Game) emitAllLocked() {
	for _, player := range g.players {
		if !player.Bot {
			g.publisher.PublishState(player.ID, g.buildViewLocked(player.ID))
		}
	}
	g.scheduleBotTurnLocked()
}

func (g *Game) scheduleBotTurnLocked() {
	if g.botTimer != nil || g.closed {
		return
	}
	if _, ok := g.botToActLocked(); !ok {
		return
	}
	g.botTimer = g.clock.AfterFunc(botThinkTime, func() {
		g.mu.Lock()
		defer g.mu.Unlock()
		g.botTimer = nil
		if g.closed {
			return
		}
		if bot, ok := g.botToActLocked(); ok {
			g.playBotTurnLocked(bot)
		}
	})
}

func (g *Game) botToActLocked() (domain.Player, bool) {
	actorID := g.currentTurnPlayerIDLocked()
	if actorID == nil {
		return domain.Player{}, false
	}
	for _, player := range g.players {
		if player.ID == *actorID && player.Bot {
			return player, true
		}
	}
	return domain.Player{}, false
}

func (g *Game) playBotTurnLocked(player domain.Player) {
	strategy := g.botStrategyLocked()
	view := g.botViewLocked(player.ID)
	switch g.phase {
	case PhaseChoosingTrump:
		_ = g.chooseTrumpLocked(player.ID, strategy.ChooseTrump(view))
	case PhaseBidding:
		bid := strategy.Bid(view)
		if forbidden, ok := g.forbiddenBidLocked(); ok {
			bid = domain.AvoidBid(bid, forbidden, g.roundNumber)
		}
		_ = g.placeBidLocked(player.ID, bid)
	case PhasePlaying:
		card := strategy.Play(view)
		if !domain.IsCardLegalToPlay(view.Hand, g.currentTrick.LeadSuit, card) {
			card = domain.LegalCardsToPlay(view.Hand, g.currentTrick.LeadSuit)[0]
		}
		_ = g.playCardLocked(player.ID, card.ID)
	}
}

func (g *Game) botViewLocked(playerID string) bot.View {
	seats := make([]string, len(g.players))
	for i, player := range g.players {
		seats[i] = player.ID
	}
	bids := map[string]int{}
	won := map[string]int{}
	for id, standing := range g.standings {
		if standing.Bid != nil {
			bids[id] = *standing.Bid
		}
		won[id] = standing.TricksWon
	}
	view := bot.View{
		Self:      playerID,
		Seats:     seats,
		Hand:      append([]domain.Card{}, g.hands[playerID]...),
		Round:     g.roundNumber,
		Trump:     g.trumpSuit,
		TrumpCard: g.trumpCard,
		BidOrder:  g.rotateFromLocked(g.players[(g.dealerIndex+1)%len(g.players)].ID),
		Bids:      bids,
		Won:       won,
		Trick:     g.currentTrick,
		History:   g.trickHistory,

		NoMatchingBids: g.noMatchingBids,
	}
	if forbidden, ok := g.forbiddenBidLocked(); ok && g.phase == PhaseBidding {
		view.Forbidden = &forbidden
	}
	return view
}
