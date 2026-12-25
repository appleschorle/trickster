package domain

func CalculateRoundScore(bid, tricksWon int) int {
	if bid == tricksWon {
		return 20 + 10*bid
	}
	return -10 * max(bid-tricksWon, tricksWon-bid)
}
