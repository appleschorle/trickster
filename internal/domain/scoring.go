package domain

// CalculateRoundScore: an exact bid pays 20 plus 10 per trick bid; missing
// the bid in either direction costs 10 per trick of difference.
func CalculateRoundScore(bid, tricksWon int) int {
	if bid == tricksWon {
		return 20 + 10*bid
	}
	diff := bid - tricksWon
	if diff < 0 {
		diff = -diff
	}
	return -10 * diff
}
