package bot

import (
	"fmt"
	"math"
	"testing"
)

func TestPersonalityIsDeterministicAndBounded(t *testing.T) {
	for seed := range int64(50) {
		for player := range 6 {
			id := fmt.Sprintf("p%d", player)
			for round := 1; round <= 20; round++ {
				p := personalityFor(seed, id, round)
				if p != personalityFor(seed, id, round) {
					t.Fatalf("seed %d %s round %d: personality changed between calls", seed, id, round)
				}
				if p.Boldness < -1 || p.Boldness > 1 {
					t.Fatalf("seed %d %s round %d: boldness %v out of range", seed, id, round, p.Boldness)
				}
			}
		}
	}
}

func TestRoundJitterStaysSmallAroundTheGameTrait(t *testing.T) {
	for seed := range int64(50) {
		base := personalityFor(seed, "p0", 0).Boldness
		for round := 1; round <= 20; round++ {
			if diff := math.Abs(personalityFor(seed, "p0", round).Boldness - base); diff > 2*roundJitter+1e-9 {
				t.Fatalf("seed %d round %d: boldness moved %v from the game trait", seed, round, diff)
			}
		}
	}
}

func TestPersonalitiesDifferBetweenPlayersAndGames(t *testing.T) {
	traits := map[float64]bool{}
	for seed := range int64(5) {
		for player := range 6 {
			traits[personalityFor(seed, fmt.Sprintf("p%d", player), 1).Boldness] = true
		}
	}
	if len(traits) < 25 {
		t.Fatalf("only %d distinct personalities among 30 players", len(traits))
	}
}

func TestBoldnessSpansBothSidesAcrossGames(t *testing.T) {
	low, high := 1.0, -1.0
	for seed := range int64(200) {
		b := personalityFor(seed, "p0", 1).Boldness
		low, high = min(low, b), max(high, b)
	}
	if low > -0.8 || high < 0.8 {
		t.Fatalf("boldness only spans [%v, %v]", low, high)
	}
}

func TestUtilityTradesOvertricksAgainstMissesByBoldness(t *testing.T) {
	bold, cautious, neutral := Personality{1}, Personality{-1}, Personality{}

	if neutral.utility(2, 2) != 40 || neutral.utility(2, 1) != -10 || neutral.utility(2, 3) != -10 {
		t.Fatalf("a neutral personality should score the plain round score")
	}
	if !(bold.utility(2, 2) > neutral.utility(2, 2) && neutral.utility(2, 2) > cautious.utility(2, 2)) {
		t.Fatalf("bold bots should value a hit most")
	}
	if !(bold.utility(2, 3) > cautious.utility(2, 3)) {
		t.Fatalf("bold bots should mind an overtrick less than cautious ones")
	}
	if !(bold.utility(2, 1) > cautious.utility(2, 1)) {
		t.Fatalf("bold bots should mind a miss less than cautious ones")
	}
	if !(bold.utility(2, 3) > bold.utility(2, 1)) {
		t.Fatalf("a bold bot should prefer an overtrick to an undertrick")
	}
	if !(cautious.utility(2, 1) > cautious.utility(2, 3)) {
		t.Fatalf("a cautious bot should prefer an undertrick to an overtrick")
	}
}

func seedWithBoldness(t *testing.T, id string, atLeast, atMost float64) int64 {
	for seed := range int64(1000) {
		if b := personalityFor(seed, id, 3).Boldness; b >= atLeast && b <= atMost {
			return seed
		}
	}
	t.Fatalf("no seed with boldness in [%v, %v]", atLeast, atMost)
	return 0
}

func TestBoldBotsBidMoreThanCautiousOnes(t *testing.T) {
	boldSeed := seedWithBoldness(t, "p1", 0.9, 1)
	cautiousSeed := seedWithBoldness(t, "p1", -1, -0.9)
	var bold, cautious int
	for seed := range int64(30) {
		v := biddingView(4, 3, seed)
		bold += NewBot(DefaultSamples, boldSeed).Bid(v)
		cautious += NewBot(DefaultSamples, cautiousSeed).Bid(v)
	}
	if bold <= cautious {
		t.Fatalf("bold bots bid %d in total, cautious bots %d", bold, cautious)
	}
}
