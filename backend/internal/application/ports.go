package application

type Publisher interface {
	PublishState(playerID string, view View)
}

type SeatReleaser interface {
	ReleaseSeats(playerIDs []string)
}
