package bot

import (
	"fmt"
	"testing"

	"trickster-backend/internal/domain"
)

func freshRound(players, size int, seed int64) *round {
	ids := make([]string, players)
	strategies := map[string]Strategy{}
	for i := range ids {
		ids[i] = fmt.Sprintf("p%d", i)
		strategies[ids[i]] = Basic{}
	}
	return dealRound(ids, 0, size, shuffled(newRand(seed)), true, strategies)
}

func biddingView(players, size int, seed int64) View {
	r := freshRound(players, size, seed)
	return r.view(r.bidOrder[0])
}

func playingView(players, size int, seed int64, played int) View {
	r := freshRound(players, size, seed)
	for _, id := range r.bidOrder {
		r.placeBid(id, size/players)
	}
	for range played {
		id := r.toPlay()
		r.play(id, domain.LegalCardsToPlay(r.hands[id], r.trick.LeadSuit)[0])
	}
	return r.view(r.toPlay())
}

func benchmarkPlay(b *testing.B, players, size int) {
	v := playingView(players, size, 3, 0)
	bot := NewBot(DefaultSamples, 1)
	b.ResetTimer()
	for range b.N {
		bot.Play(v)
	}
}

func benchmarkBid(b *testing.B, players, size int) {
	v := biddingView(players, size, 3)
	bot := NewBot(DefaultSamples, 1)
	b.ResetTimer()
	for range b.N {
		bot.Bid(v)
	}
}

func BenchmarkPlayThreePlayersTwentyCards(b *testing.B) { benchmarkPlay(b, 3, 20) }
func BenchmarkPlaySixPlayersTenCards(b *testing.B)      { benchmarkPlay(b, 6, 10) }
func BenchmarkBidThreePlayersTwentyCards(b *testing.B)  { benchmarkBid(b, 3, 20) }
func BenchmarkBidSixPlayersTenCards(b *testing.B)       { benchmarkBid(b, 6, 10) }
