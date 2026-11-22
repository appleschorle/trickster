package application

// Publisher is the outbound port: however a Game's state reaches a given
// player is none of the application layer's business. The websocket
// adapter implements this to route each View to the right connection.
type Publisher interface {
	PublishState(playerID string, view View)
}
