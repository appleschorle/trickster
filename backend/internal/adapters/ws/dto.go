package ws

import (
	"trickster-backend/internal/application"
	"trickster-backend/internal/domain"
)

func toStateDTO(view application.View) stateDTO {
	players := mapSlice(view.Players, func(player application.PlayerView) playerDTO {
		return playerDTO{ID: player.ID, Name: player.Name, Connected: player.Connected, Bot: player.Bot, Ready: player.Ready}
	})

	standings := make(map[string]standingDTO, len(view.Standings))
	for id, standing := range view.Standings {
		standings[id] = standingDTO{
			PlayerID:  standing.PlayerID,
			Score:     standing.Score,
			Bid:       standing.Bid,
			TricksWon: standing.TricksWon,
			Rounds: mapSlice(standing.Rounds, func(round application.RoundResult) roundResultDTO {
				return roundResultDTO{Bid: round.Bid, TricksWon: round.TricksWon, Points: round.Points}
			}),
		}
	}

	var trumpCard *cardDTO
	if view.TrumpCard != nil {
		trumpCard = new(toCardDTO(*view.TrumpCard))
	}

	currentTrick := toTrickDTO(view.CurrentTrick)
	currentTrick.WinningCardID = view.WinningCardID

	return stateDTO{
		GameID:            view.GameID,
		SelfPlayerID:      view.SelfPlayerID,
		HostPlayerID:      view.HostPlayerID,
		CanStart:          view.CanStart,
		CanCancel:         view.CanCancel,
		Phase:             string(view.Phase),
		Players:           players,
		Standings:         standings,
		MinPlayers:        view.MinPlayers,
		MaxPlayers:        view.MaxPlayers,
		RoundNumber:       view.RoundNumber,
		TotalRounds:       view.TotalRounds,
		TrumpCard:         trumpCard,
		TrumpSuit:         suitString(view.TrumpSuit),
		TurnPlayerID:      view.TurnPlayerID,
		DealerPlayerID:    view.DealerPlayerID,
		Hand:              mapSlice(view.Hand, toCardDTO),
		LegalCardIds:      view.LegalCardIDs,
		CurrentTrick:      currentTrick,
		LastTrickWinnerID: view.LastTrickWinnerID,
		Unseen:            unseenDTO{Aces: view.Unseen.Aces, Jokers: view.Unseen.Jokers},
		NoMatchingBids:    view.NoMatchingBids,
		ForbiddenBid:      view.ForbiddenBid,
		ThinkingTimes: mapSlice(view.ThinkingTimes, func(t application.ThinkingTime) thinkingTimeDTO {
			return thinkingTimeDTO{PlayerID: t.PlayerID, TotalMs: t.Total.Milliseconds(), Moves: t.Moves}
		}),
	}
}

func mapSlice[T, U any](items []T, convert func(T) U) []U {
	out := make([]U, len(items))
	for i, item := range items {
		out[i] = convert(item)
	}
	return out
}

func suitString(suit *domain.Suit) *string {
	if suit == nil {
		return nil
	}
	return new(string(*suit))
}
