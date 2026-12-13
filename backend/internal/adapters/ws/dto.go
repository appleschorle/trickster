package ws

import "trickster-backend/internal/application"

func toStateDTO(view application.View) stateDTO {
	players := make([]playerDTO, len(view.Players))
	for i, player := range view.Players {
		players[i] = playerDTO{ID: player.ID, Name: player.Name, Connected: player.Connected, Bot: player.Bot, Ready: player.Ready}
	}

	standings := make(map[string]standingDTO, len(view.Standings))
	for id, standing := range view.Standings {
		rounds := make([]roundResultDTO, len(standing.Rounds))
		for i, round := range standing.Rounds {
			rounds[i] = roundResultDTO{Bid: round.Bid, TricksWon: round.TricksWon, Points: round.Points}
		}
		standings[id] = standingDTO{
			PlayerID:  standing.PlayerID,
			Score:     standing.Score,
			Bid:       standing.Bid,
			TricksWon: standing.TricksWon,
			Rounds:    rounds,
		}
	}

	hand := make([]cardDTO, len(view.Hand))
	for i, card := range view.Hand {
		hand[i] = toCardDTO(card)
	}

	var trumpCard *cardDTO
	if view.TrumpCard != nil {
		card := toCardDTO(*view.TrumpCard)
		trumpCard = &card
	}

	currentTrick := toTrickDTO(view.CurrentTrick)
	currentTrick.WinningCardID = view.WinningCardID

	var trumpSuit *string
	if view.TrumpSuit != nil {
		suit := string(*view.TrumpSuit)
		trumpSuit = &suit
	}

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
		TrumpSuit:         trumpSuit,
		TurnPlayerID:      view.TurnPlayerID,
		DealerPlayerID:    view.DealerPlayerID,
		Hand:              hand,
		LegalCardIds:      view.LegalCardIDs,
		CurrentTrick:      currentTrick,
		LastTrickWinnerID: view.LastTrickWinnerID,
		Unseen:            unseenDTO{Aces: view.Unseen.Aces, Jokers: view.Unseen.Jokers},
		NoMatchingBids:    view.NoMatchingBids,
		ForbiddenBid:      view.ForbiddenBid,
	}
}
