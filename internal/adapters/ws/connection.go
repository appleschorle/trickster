package ws

import (
	"sync"

	"github.com/gorilla/websocket"
)

// connection wraps one client's websocket with a write mutex, since a
// gorilla/websocket.Conn forbids concurrent writers - PublishState can be
// triggered by any other player's action while this connection's own read
// loop is also writing an error back.
type connection struct {
	socket *websocket.Conn

	writeMu  sync.Mutex
	gameID   string
	playerID string
}

func (c *connection) joined() bool {
	return c.playerID != ""
}

func (c *connection) writeJSON(v any) {
	c.writeMu.Lock()
	defer c.writeMu.Unlock()
	_ = c.socket.WriteJSON(v)
}

func (c *connection) writeError(message string) {
	c.writeJSON(outgoingErrorMessage{Type: "error", Message: message})
}
