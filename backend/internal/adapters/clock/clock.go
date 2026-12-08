// Package clock adapts the real wall clock to the application's Clock port.
package clock

import (
	"time"

	"trickster-backend/internal/application"
)

type Real struct{}

func (Real) Now() time.Time { return time.Now() }

func (Real) AfterFunc(d time.Duration, f func()) application.Timer {
	return time.AfterFunc(d, f)
}
