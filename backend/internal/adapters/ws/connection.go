package ws

import (
	"encoding/json"
	"errors"
	"sync"
	"time"

	"github.com/gorilla/websocket"

	"trickster-backend/internal/application"
)

const (
	writeWait  = 10 * time.Second
	pongWait   = 60 * time.Second
	pingPeriod = 25 * time.Second // must stay below pongWait

	maxMessageSize = 4096
	sendBuffer     = 32

	closeReplaced = 4000
)

type connection struct {
	socket   *websocket.Conn
	limitKey string
	limit    bucket // read-loop goroutine only

	out       chan []byte
	done      chan struct{}
	closeOnce sync.Once
}

func newConnection(socket *websocket.Conn, limitKey string) *connection {
	return &connection{
		socket:   socket,
		limitKey: limitKey,
		limit:    newBucket(messagesBurst),
		out:      make(chan []byte, sendBuffer),
		done:     make(chan struct{}),
	}
}

// Called while a Game's lock is held, so it must never block: a full queue
// drops the connection instead.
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

func (c *connection) writeError(code, message string) {
	c.send(outgoingErrorMessage{Type: "error", Code: code, Message: message})
}

func (c *connection) writeAppError(err error) {
	var coded *application.Error
	if errors.As(err, &coded) {
		c.writeError(coded.Code, coded.Message)
		return
	}
	c.writeError("", err.Error())
}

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
