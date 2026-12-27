package application

import "trickster-backend/internal/domain"

type GamePhase string

const (
	PhaseLobby         GamePhase = "lobby"
	PhaseChoosingTrump GamePhase = "choosing-trump"
	PhaseBidding       GamePhase = "bidding"
	PhasePlaying       GamePhase = "playing"
	PhaseTrickComplete GamePhase = "trick-complete"
	PhaseRoundScored   GamePhase = "round-scored"
	PhaseFinished      GamePhase = "finished"
)

type PlayerView struct {
	ID        string
	Name      string
	Connected bool
	Bot       bool
	Ready     bool
}

type RoundResult struct {
	Bid       int
	TricksWon int
	Points    int
}

type PlayerStanding struct {
	PlayerID  string
	Score     int
	Bid       *int
	TricksWon int
	Rounds    []RoundResult
}

type View struct {
	GameID            string
	SelfPlayerID      string
	HostPlayerID      string
	CanStart          bool
	CanCancel         bool
	Phase             GamePhase
	Players           []PlayerView
	Standings         map[string]PlayerStanding
	MinPlayers        int
	MaxPlayers        int
	RoundNumber       int
	TotalRounds       int
	TrumpCard         *domain.Card
	TrumpSuit         *domain.Suit
	TurnPlayerID      *string
	DealerPlayerID    *string
	Hand              []domain.Card
	LegalCardIDs      []string
	CurrentTrick      domain.Trick
	WinningCardID     *string
	LastTrickWinnerID *string
	Unseen            domain.UnseenSpecials
	NoMatchingBids    bool
	ForbiddenBid      *int
	ThinkingTimes     []ThinkingTime
}
