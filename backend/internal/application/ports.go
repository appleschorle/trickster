package application

import "time"

type Publisher interface {
	PublishState(playerID string, view View)
	PublishReaction(playerID string, event ReactionEvent)
}

type SeatReleaser interface {
	ReleaseSeats(playerIDs []string)
}

// Clock is the application's only source of time, so tests can drive the
// game's pauses and timeouts without waiting for them.
type Clock interface {
	Now() time.Time
	AfterFunc(d time.Duration, f func()) Timer
}

type Timer interface {
	Stop() bool
}
