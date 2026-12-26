package application

import (
	"errors"
	"fmt"
	"maps"
	"reflect"
	"slices"
)

func (s simSnapshot) viewViolation(id string, v View) error {
	if v.Phase != s.phase || v.RoundNumber != s.roundNumber || v.HostPlayerID != s.hostID {
		return fmt.Errorf("view says %s round %d host %s, game is %s round %d host %s", v.Phase, v.RoundNumber, v.HostPlayerID, s.phase, s.roundNumber, s.hostID)
	}
	if len(v.Players) != len(s.players) {
		return fmt.Errorf("view lists %d players, game has %d", len(v.Players), len(s.players))
	}
	for i, player := range v.Players {
		if player.ID != s.players[i].ID || player.Bot != s.players[i].Bot || player.Connected != s.connected[player.ID] {
			return fmt.Errorf("view seat %d is %+v, game has %+v connected=%v", i, player, s.players[i], s.connected[player.ID])
		}
	}
	if s.phase == PhaseLobby {
		return nil
	}
	if !slices.Equal(v.Hand, s.hands[id]) {
		return fmt.Errorf("view hand %v, game hand %v", v.Hand, s.hands[id])
	}
	if got := derefOrEmpty(v.TurnPlayerID); got != s.expectedTurn() {
		return fmt.Errorf("view turn %q, want %q", got, s.expectedTurn())
	}
	if got, want := derefOrEmpty(v.DealerPlayerID), s.seatFrom(s.dealerIndex, 0); got != want {
		return fmt.Errorf("view dealer %q, want %q", got, want)
	}
	if !maps.EqualFunc(v.Standings, s.standings, func(a, b PlayerStanding) bool { return reflect.DeepEqual(a, b) }) {
		return errors.New("view standings differ from the game's")
	}
	if got, want := v.ForbiddenBid, s.forbiddenBid(); !reflect.DeepEqual(got, want) {
		return fmt.Errorf("view forbidden bid %v, want %v", got, want)
	}
	legal := map[string]bool{}
	for _, card := range s.hands[id] {
		if simLegal(s.hands[id], simLedSuit(s.trick.Plays), card) {
			legal[card.ID] = true
		}
	}
	if len(v.LegalCardIDs) != len(legal) || slices.ContainsFunc(v.LegalCardIDs, func(cardID string) bool { return !legal[cardID] }) {
		return fmt.Errorf("view legal cards %v, want %v", v.LegalCardIDs, slices.Sorted(maps.Keys(legal)))
	}
	return s.leakViolation(id, v)
}

func (s simSnapshot) forbiddenBid() *int {
	if s.phase != PhaseBidding || !s.noMatchingBids {
		return nil
	}
	total, placed := 0, 0
	for _, standing := range s.standings {
		if standing.Bid != nil {
			total += *standing.Bid
			placed++
		}
	}
	if placed != len(s.players)-1 || s.roundNumber < total {
		return nil
	}
	return new(s.roundNumber - total)
}

func (s simSnapshot) leakViolation(id string, v View) error {
	visible := slices.Clone(v.Hand)
	if v.TrumpCard != nil {
		visible = append(visible, *v.TrumpCard)
	}
	for _, play := range v.CurrentTrick.Plays {
		visible = append(visible, play.Card)
	}
	for other, hand := range s.hands {
		if other == id {
			continue
		}
		for _, card := range hand {
			if slices.Contains(visible, card) {
				return fmt.Errorf("%s's view shows %s from %s's hand", id, card.ID, other)
			}
		}
	}
	return nil
}
