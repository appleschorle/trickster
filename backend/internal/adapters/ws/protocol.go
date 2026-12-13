package ws

import "trickster-backend/internal/domain"

type incomingEnvelope struct {
	Type string `json:"type"`
}

type tableMessage struct {
	GameID         string `json:"gameId"`
	PlayerName     string `json:"playerName"`
	Seats          int    `json:"seats"`
	NoMatchingBids bool   `json:"noMatchingBids"`
}

type setReadyMessage struct {
	Ready bool `json:"ready"`
}

type placeBidMessage struct {
	Bid int `json:"bid"`
}

type removeBotMessage struct {
	PlayerID string `json:"playerId"`
}

type playCardMessage struct {
	CardID string `json:"cardId"`
}

type chooseTrumpMessage struct {
	Suit string `json:"suit"`
}

type cardDTO struct {
	ID   string `json:"id"`
	Kind string `json:"kind"`
	Suit string `json:"suit,omitempty"`
	Rank int    `json:"rank,omitempty"`
}

type trickPlayDTO struct {
	PlayerID string  `json:"playerId"`
	Card     cardDTO `json:"card"`
}

type trickDTO struct {
	LeadSuit      *string        `json:"leadSuit"`
	Plays         []trickPlayDTO `json:"plays"`
	WinningCardID *string        `json:"winningCardId"`
}

type playerDTO struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Connected bool   `json:"connected"`
	Bot       bool   `json:"bot"`
	Ready     bool   `json:"ready"`
}

type unseenDTO struct {
	Aces   int `json:"aces"`
	Jokers int `json:"jokers"`
}

type roundResultDTO struct {
	Bid       int `json:"bid"`
	TricksWon int `json:"tricksWon"`
	Points    int `json:"points"`
}

type standingDTO struct {
	PlayerID  string           `json:"playerId"`
	Score     int              `json:"score"`
	Bid       *int             `json:"bid"`
	TricksWon int              `json:"tricksWon"`
	Rounds    []roundResultDTO `json:"rounds"`
}

type stateDTO struct {
	GameID            string                 `json:"gameId"`
	SelfPlayerID      string                 `json:"selfPlayerId"`
	HostPlayerID      string                 `json:"hostPlayerId"`
	CanStart          bool                   `json:"canStart"`
	CanCancel         bool                   `json:"canCancel"`
	Phase             string                 `json:"phase"`
	Players           []playerDTO            `json:"players"`
	Standings         map[string]standingDTO `json:"standings"`
	MinPlayers        int                    `json:"minPlayers"`
	MaxPlayers        int                    `json:"maxPlayers"`
	RoundNumber       int                    `json:"roundNumber"`
	TotalRounds       int                    `json:"totalRounds"`
	TrumpCard         *cardDTO               `json:"trumpCard"`
	TrumpSuit         *string                `json:"trumpSuit"`
	TurnPlayerID      *string                `json:"turnPlayerId"`
	DealerPlayerID    *string                `json:"dealerPlayerId"`
	Hand              []cardDTO              `json:"hand"`
	LegalCardIds      []string               `json:"legalCardIds"`
	CurrentTrick      trickDTO               `json:"currentTrick"`
	LastTrickWinnerID *string                `json:"lastTrickWinnerId"`
	Unseen            unseenDTO              `json:"unseen"`
	NoMatchingBids    bool                   `json:"noMatchingBids"`
	ForbiddenBid      *int                   `json:"forbiddenBid"`
}

type outgoingStateMessage struct {
	Type  string   `json:"type"`
	State stateDTO `json:"state"`
}

type outgoingUnseatedMessage struct {
	Type   string `json:"type"`
	Reason string `json:"reason,omitempty"`
}

type outgoingErrorMessage struct {
	Type    string `json:"type"`
	Message string `json:"message"`
}

func toCardDTO(card domain.Card) cardDTO {
	dto := cardDTO{ID: card.ID, Kind: string(card.Kind)}
	if card.Kind == domain.Standard {
		dto.Suit = string(card.Suit)
		dto.Rank = card.Rank
	}
	return dto
}

func toTrickDTO(trick domain.Trick) trickDTO {
	var leadSuit *string
	if trick.LeadSuit != nil {
		suit := string(*trick.LeadSuit)
		leadSuit = &suit
	}

	plays := make([]trickPlayDTO, len(trick.Plays))
	for i, play := range trick.Plays {
		plays[i] = trickPlayDTO{PlayerID: play.PlayerID, Card: toCardDTO(play.Card)}
	}

	return trickDTO{LeadSuit: leadSuit, Plays: plays}
}
