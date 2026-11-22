package ws

import (
	"encoding/json"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

const (
	// writeWait bounds every write, so a stalled client can't hold a
	// goroutine forever.
	writeWait = 10 * time.Second
	// pongWait is how long we wait to hear from a client (a pong or any
	// message) before treating the connection as dead.
	pongWait = 60 * time.Second
	// pingPeriod must be shorter than pongWait so a healthy client always
	// answers in time.
	pingPeriod = 25 * time.Second

	maxMessageSize = 4096
	sendBuffer     = 32

	// closeReplaced tells a client its session was taken over by a newer
	// connection (another tab), so it should not reconnect on its own.
	closeReplaced = 4000
)

// connection is one client's websocket. Outgoing messages go through a
// buffered queue drained by writePump, so publishing state (which happens
// while a Game's lock is held) never blocks on a slow client: if the queue
// fills, the connection is dropped and the client reconnects.
type connection struct {
	socket *websocket.Conn
	ip     string
	// limit is only touched by the read loop's goroutine.
	limit bucket

	out       chan []byte
	done      chan struct{}
	closeOnce sync.Once
}

func newConnection(socket *websocket.Conn, ip string) *connection {
	return &connection{
		socket: socket,
		ip:     ip,
		limit:  newBucket(messagesBurst),
		out:    make(chan []byte, sendBuffer),
		done:   make(chan struct{}),
	}
}

func (c *connection) send(v any) {
	data, err := json.Marshal(v)
	if err != nil {
		return
	}
	select {
	case c.out <- data:
	case <-c.done:
	default:
		c.close()
	}
}

func (c *connection) writeError(message string) {
	c.send(outgoingErrorMessage{Type: "error", Message: message})
}

// closeWith sends a close frame with the given code before closing.
func (c *connection) closeWith(code int, reason string) {
	_ = c.socket.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(code, reason), time.Now().Add(writeWait))
	c.close()
}

func (c *connection) close() {
	c.closeOnce.Do(func() {
		close(c.done)
		c.socket.Close()
	})
}

func (c *connection) writePump() {
	ticker := time.NewTicker(pingPeriod)
	defer ticker.Stop()

	for {
		select {
		case data := <-c.out:
			_ = c.socket.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.socket.WriteMessage(websocket.TextMessage, data); err != nil {
				c.close()
				return
			}
		case <-ticker.C:
			if err := c.socket.WriteControl(websocket.PingMessage, nil, time.Now().Add(writeWait)); err != nil {
				c.close()
				return
			}
		case <-c.done:
			return
		}
	}
}

// readLoop hands each incoming message to handle until the connection
// fails or goes quiet for longer than pongWait.
func (c *connection) readLoop(handle func(raw []byte)) {
	c.socket.SetReadLimit(maxMessageSize)
	extend := func() { _ = c.socket.SetReadDeadline(time.Now().Add(pongWait)) }
	extend()
	c.socket.SetPongHandler(func(string) error {
		extend()
		return nil
	})

	for {
		_, raw, err := c.socket.ReadMessage()
		if err != nil {
			return
		}
		extend()
		handle(raw)
	}
}
