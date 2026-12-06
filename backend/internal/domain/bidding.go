package domain

func ForbiddenLastBid(roundNumber, otherBidsTotal int) (int, bool) {
	forbidden := roundNumber - otherBidsTotal
	return forbidden, forbidden >= 0
}

func AvoidBid(bid, forbidden, roundNumber int) int {
	if bid != forbidden {
		return bid
	}
	if bid+1 <= roundNumber {
		return bid + 1
	}
	return bid - 1
}
