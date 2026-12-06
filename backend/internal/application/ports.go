package application

type Publisher interface {
	PublishState(playerID string, view View)
}
