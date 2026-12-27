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
	Practice       bool   `json:"practice"`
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

type removePlayerMessage struct {
	PlayerID string `json:"playerId"`
}

type moveSeatMessage struct {
	PlayerID string `json:"playerId"`
	ToIndex  int    `json:"toIndex"`
}

type playCardMessage struct {
	CardID string `json:"cardId"`
}

type chooseTrumpMessage struct {
	Suit string `json:"suit"`
}

type sendReactionMessage struct {
	Reaction string `json:"reaction"`
}

type outgoingReactionMessage struct {
	Type     string `json:"type"`
	Seq      int    `json:"seq"`
	PlayerID string `json:"playerId"`
	Reaction string `json:"reaction"`
}

type cardDTO struct {
	ID   string `json:"id"`
	Kind string `json:"kind"`
	Rank int    `json:"rank"`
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

type thinkingTimeDTO struct {
	PlayerID string `json:"playerId"`
	TotalMs  int64  `json:"totalMs"`
	Moves    int    `json:"moves"`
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
	ThinkingTimes     []thinkingTimeDTO      `json:"thinkingTimes"`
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
	Code    string `json:"code,omitempty"`
	Message string `json:"message"`
}

const (
	aceRank   = domain.CardsPerSuit + 1
	jokerRank = 0
)

func toCardDTO(card domain.Card) cardDTO {
	switch card.Kind {
	case domain.Ace:
		return cardDTO{ID: card.ID, Kind: string(domain.Ace), Rank: aceRank}
	case domain.Joker:
		return cardDTO{ID: card.ID, Kind: string(domain.Joker), Rank: jokerRank}
	default:
		return cardDTO{ID: card.ID, Kind: string(card.Suit), Rank: card.Rank}
	}
}

func toTrickDTO(trick domain.Trick) trickDTO {
	return trickDTO{
		LeadSuit: suitString(trick.LeadSuit),
		Plays: mapSlice(trick.Plays, func(play domain.TrickPlay) trickPlayDTO {
			return trickPlayDTO{PlayerID: play.PlayerID, Card: toCardDTO(play.Card)}
		}),
	}
}
