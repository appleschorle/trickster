package application

import (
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

	thinking thinkingClock

	newDeck  func() []domain.Card
	strategy func() bot.Strategy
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
		thinking:       newThinkingClock(),
		phase:          PhaseLobby,
		currentTrick:   domain.EmptyTrick(),
		newDeck:        func() []domain.Card { return domain.Shuffle(domain.CreateDeck()) },
		strategy:       simStrategy(clock.Now().UnixNano()),
	}
}

func (g *Game) Join(playerID, playerName string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed {
		return errNoSuchTable
	}
	if g.phase != PhaseLobby {
		return errGameStarted
	}
	if len(g.players) >= g.seats {
		return errTableFull
	}

	g.seatLocked(domain.Player{ID: playerID, Name: playerName})
	g.emitAllLocked()
	return nil
}

func (g *Game) AddBot(requesterID string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if err := g.checkHostInLobbyLocked(requesterID, "add or remove bots"); err != nil {
		return err
	}
	if len(g.players) >= g.seats {
		return errTableFull
	}

	g.seatBotLocked()
	g.emitAllLocked()
	return nil
}

func (g *Game) RemoveBot(requesterID, botID string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if err := g.checkHostInLobbyLocked(requesterID, "add or remove bots"); err != nil {
		return err
	}
	if player, ok := g.playerLocked(botID); !ok || !player.Bot {
		return newError("noSuchBot", "no such bot at this table")
	}
	g.removeLocked(botID)
	return nil
}

func (g *Game) RemovePlayer(requesterID, playerID string) error {
	g.mu.Lock()
	defer g.mu.Unlock()

	if err := g.checkHostInLobbyLocked(requesterID, "remove players"); err != nil {
		return err
	}
	if playerID == requesterID {
		return newError("cantRemoveSelf", "you can't remove yourself - leave instead")
	}
	if player, ok := g.playerLocked(playerID); !ok || player.Bot {
		return newError("noSuchPlayer", "no such player at this table")
	}
	g.removeLocked(playerID)
	return nil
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
		return errGameStarted
	}
	if playerID == g.hostID {
		return newError("hostAlwaysReady", "the host is ready by starting the game")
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
		return newError("hostOnly", "only the host can "+action)
	}
	if g.phase != PhaseLobby {
		return errGameStarted
	}
	return nil
}

func (g *Game) seatLocked(player domain.Player) {
	g.players = append(g.players, player)
	g.standings[player.ID] = PlayerStanding{PlayerID: player.ID}
	g.connected[player.ID] = true
}

func (g *Game) seatBotLocked() {
	g.seatLocked(domain.Player{ID: newBotID(), Name: g.nextBotNameLocked(), Bot: true})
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

// The grace period depends on who is host now, not at disconnect; wait is what is left of it.
func (g *Game) RemoveIfStillDisconnected(playerID string, at time.Time) (removed, empty bool, wait time.Duration) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed || g.phase != PhaseLobby || g.connected[playerID] || !g.disconnectedAt[playerID].Equal(at) {
		return false, false, 0
	}
	grace := lobbyGrace
	if playerID == g.hostID {
		grace = hostLobbyGrace
	}
	if left := grace - g.clock.Now().Sub(at); left > 0 {
		return false, false, left
	}
	return true, g.removeLocked(playerID), 0
}

func (g *Game) HumanIDs() []string {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.humanIDsLocked()
}

func (g *Game) humanIDsLocked() []string {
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

	g.closeLocked()
}

func (g *Game) closeLocked() {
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
		return errGameStarted
	}
	if playerID != g.hostID {
		return newError("hostOnly", "only the host can start the game")
	}
	if len(g.players) < domain.MinPlayers {
		return newError("needPlayers", fmt.Sprintf("need at least %d players to start", domain.MinPlayers))
	}
	if !g.allConnectedLocked() {
		return newError("waitReconnect", "waiting for everyone to reconnect")
	}
	if !g.allReadyLocked() {
		return newError("waitReady", "waiting for everyone to get ready")
	}

	g.dealFirstRoundLocked()
	return nil
}

// StartPractice must publish nothing before the deal, so clients never see a lobby.
func (g *Game) StartPractice(playerName string) {
	g.mu.Lock()
	defer g.mu.Unlock()

	g.seatLocked(domain.Player{ID: g.hostID, Name: playerName})
	for len(g.players) < g.seats {
		g.seatBotLocked()
	}
	g.dealFirstRoundLocked()
}

func (g *Game) dealFirstRoundLocked() {
	g.dealerIndex = len(g.players) - 1
	g.roundNumber = 0
	g.startNextRoundLocked()
}

func (g *Game) Cancel(requesterID string) ([]string, error) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed {
		return nil, errNoSuchTable
	}
	if g.phase == PhaseLobby {
		return nil, newError("notStarted", "the game hasn't started - leave the table instead")
	}
	if !g.canCancelLocked(requesterID) {
		return nil, newError("hostOnly", "only the host can cancel the game")
	}

	g.closeLocked()
	return g.humanIDsLocked(), nil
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
	g.players = slices.DeleteFunc(g.players, func(player domain.Player) bool { return player.ID == playerID })
	delete(g.standings, playerID)
	delete(g.connected, playerID)
	delete(g.ready, playerID)
	delete(g.disconnectedAt, playerID)

	humans := g.humanIDsLocked()
	if len(humans) == 0 {
		g.closed = true
		return true
	}
	if g.hostID == playerID {
		g.hostID = humans[0]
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
		return newError("trumpClosed", "trump is not being chosen right now")
	}
	if g.players[g.dealerIndex].ID != playerID {
		return newError("dealerOnly", "only the dealer may choose trump")
	}
	if !suit.Valid() {
		return newError("badSuit", "not a valid suit")
	}

	g.trumpSuit = &suit
	g.thinking.moves[playerID]++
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
		return newError("bidClosed", "bidding is not open right now")
	}
	if !g.isTurnLocked(playerID) {
		return newError("notYourTurn", "it is not your turn to bid")
	}
	if bid < 0 || bid > g.roundNumber {
		return newError("bidRange", fmt.Sprintf("bid must be between 0 and %d", g.roundNumber))
	}
	if forbidden, ok := g.forbiddenBidLocked(); ok && bid == forbidden {
		return newError("bidForbidden", fmt.Sprintf("the last bid cannot make the total %d - bid anything but %d", g.roundNumber, forbidden))
	}

	standing := g.standings[playerID]
	standing.Bid = &bid
	g.standings[playerID] = standing
	g.thinking.moves[playerID]++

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
		return newError("playClosed", "play is not open right now")
	}
	if !g.isTurnLocked(playerID) {
		return newError("notYourTurn", "it is not your turn to play")
	}

	hand := g.hands[playerID]
	index := slices.IndexFunc(hand, func(card domain.Card) bool { return card.ID == cardID })
	if index == -1 {
		return newError("cardNotInHand", "that card is not in your hand")
	}

	card := hand[index]
	if !domain.IsCardLegalToPlay(hand, g.currentTrick.LeadSuit, card) {
		return newError("cardIllegal", "that card is not legal to play right now")
	}

	g.thinking.moves[playerID]++
	g.applyCardPlayLocked(playerID, card)
	return nil
}

func (g *Game) isTurnLocked(playerID string) bool {
	return g.turnPointer < len(g.turnOrder) && g.turnOrder[g.turnPointer] == playerID
}

func (g *Game) playerLocked(playerID string) (domain.Player, bool) {
	i := slices.IndexFunc(g.players, func(player domain.Player) bool { return player.ID == playerID })
	if i < 0 {
		return domain.Player{}, false
	}
	return g.players[i], true
}

func (g *Game) hasPlayerLocked(playerID string) bool {
	_, ok := g.playerLocked(playerID)
	return ok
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
	dealt := domain.DealRound(g.newDeck(), g.players, g.roundNumber)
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
	g.turnOrder = g.bidOrderLocked()
	g.turnPointer = 0

	trump := domain.ResolveTrumpFromFlip(dealt.FlippedCard)
	switch trump.Type {
	case domain.TrumpFixed:
		g.trumpSuit = new(trump.Suit)
		g.startBiddingLocked()
	case domain.TrumpNone:
		g.trumpSuit = nil
		g.startBiddingLocked()
	case domain.TrumpDealerChoice:
		g.trumpSuit = nil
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
	g.hands[playerID] = domain.RemoveCard(g.hands[playerID], card.ID)

	g.currentTrick = g.currentTrick.With(playerID, card)
	g.playedThisRound = append(g.playedThisRound, card)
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

func (g *Game) seatIDsLocked() []string {
	ids := make([]string, len(g.players))
	for i, player := range g.players {
		ids[i] = player.ID
	}
	return ids
}

func (g *Game) rotateFromLocked(playerID string) []string {
	ids := g.seatIDsLocked()
	return domain.Rotate(ids, max(slices.Index(ids, playerID), 0))
}

func (g *Game) bidOrderLocked() []string {
	return domain.Rotate(g.seatIDsLocked(), (g.dealerIndex+1)%len(g.players))
}

func (g *Game) currentTurnPlayerIDLocked() *string {
	switch {
	case (g.phase == PhaseBidding || g.phase == PhasePlaying) && g.turnPointer < len(g.turnOrder):
		return new(g.turnOrder[g.turnPointer])
	case g.phase == PhaseChoosingTrump:
		return new(g.players[g.dealerIndex].ID)
	}
	return nil
}

func (g *Game) buildViewLocked(selfPlayerID string) View {
	var dealerPlayerID *string
	if len(g.players) > 0 && g.phase != PhaseLobby {
		dealerPlayerID = new(g.players[g.dealerIndex].ID)
	}

	standings := make(map[string]PlayerStanding, len(g.standings))
	for id, standing := range g.standings {
		standing.Rounds = slices.Clone(standing.Rounds)
		standings[id] = standing
	}

	var forbiddenBid *int
	if forbidden, ok := g.forbiddenBidLocked(); ok {
		forbiddenBid = new(forbidden)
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
			i := slices.IndexFunc(g.currentTrick.Plays, func(play domain.TrickPlay) bool { return play.PlayerID == winnerID })
			winningCardID = new(g.currentTrick.Plays[i].Card.ID)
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
		seen := slices.Concat(hand, g.playedThisRound)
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
		Hand:              slices.Clone(hand),
		LegalCardIDs:      legalCardIDs,
		CurrentTrick:      g.currentTrick,
		WinningCardID:     winningCardID,
		LastTrickWinnerID: g.lastTrickWinnerID,
		Unseen:            unseen,
		NoMatchingBids:    g.noMatchingBids,
		ForbiddenBid:      forbiddenBid,
		ThinkingTimes:     g.thinkingTimesLocked(),
	}
}

func (g *Game) emitAllLocked() {
	g.syncThinkingLocked()
	for _, id := range g.humanIDsLocked() {
		g.publisher.PublishState(id, g.buildViewLocked(id))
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
	player, ok := g.playerLocked(*actorID)
	return player, ok && player.Bot
}

func (g *Game) playBotTurnLocked(player domain.Player) {
	strategy := g.strategy()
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
		card := domain.LegalOrFirst(view.Hand, g.currentTrick.LeadSuit, strategy.Play(view))
		_ = g.playCardLocked(player.ID, card.ID)
	}
}

func (g *Game) botViewLocked(playerID string) bot.View {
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
		Seats:     g.seatIDsLocked(),
		Hand:      slices.Clone(g.hands[playerID]),
		Round:     g.roundNumber,
		Trump:     g.trumpSuit,
		TrumpCard: g.trumpCard,
		BidOrder:  g.bidOrderLocked(),
		Bids:      bids,
		Won:       won,
		Trick:     g.currentTrick,
		History:   g.trickHistory,

		NoMatchingBids: g.noMatchingBids,
	}
	if forbidden, ok := g.forbiddenBidLocked(); ok {
		view.Forbidden = new(forbidden)
	}
	return view
}
