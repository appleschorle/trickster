package application

import "trickster-backend/internal/domain"

type GamePhase string

const (
	PhaseLobby         GamePhase = "lobby"
	PhaseChoosingTrump GamePhase = "choosing-trump"
	PhaseBidding       GamePhase = "bidding"
	PhasePlaying       GamePhase = "playing"
	PhaseRoundScored   GamePhase = "round-scored"
	PhaseFinished      GamePhase = "finished"
)

type PlayerView struct {
	ID        string
	Name      string
	Connected bool
}

type PlayerStanding struct {
	PlayerID  string
	Score     int
	Bid       *int
	TricksWon int
}

// View is the per-player projection of a Game: the same shape as every
// player's local GameState on the frontend, with Hand holding only the
// cards dealt to SelfPlayerID.
type View struct {
	GameID            string
	SelfPlayerID      string
	HostPlayerID      string
	CanStart          bool
	Phase             GamePhase
	Players           []PlayerView
	Standings         map[string]PlayerStanding
	RoundNumber       int
	TrumpSuit         *domain.Suit
	TurnPlayerID      *string
	DealerPlayerID    *string
	Hand              []domain.Card
	LegalCardIDs      []string
	CurrentTrick      domain.Trick
	LastTrickWinnerID *string
}
