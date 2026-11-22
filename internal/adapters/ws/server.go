package ws

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"sync"

	"github.com/gorilla/websocket"

	"trickster-backend/internal/application"
	"trickster-backend/internal/domain"
)

// Server is the inbound adapter: it upgrades HTTP connections to
// websockets, translates wire messages into Hub calls, and - as the
// application layer's Publisher - routes each player's View back down
// their own connection.
type Server struct {
	hub      *application.Hub
	upgrader websocket.Upgrader

	mu    sync.Mutex
	conns map[string]*connection // playerID -> connection
}

func NewServer() *Server {
	s := &Server{
		conns: map[string]*connection{},
		// The zero Upgrader uses gorilla's same-origin check: the frontend
		// reaches us through a /ws proxy on its own origin.
		upgrader: websocket.Upgrader{},
	}
	s.hub = application.NewHub(s)
	return s
}

func (s *Server) PublishState(playerID string, view application.View) {
	s.mu.Lock()
	conn, ok := s.conns[playerID]
	s.mu.Unlock()
	if !ok {
		return
	}
	conn.writeJSON(outgoingStateMessage{Type: "state", State: toStateDTO(view)})
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	socket, err := s.upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	s.handleConnection(&connection{socket: socket})
}

func (s *Server) handleConnection(conn *connection) {
	defer func() {
		if conn.playerID != "" {
			s.mu.Lock()
			delete(s.conns, conn.playerID)
			s.mu.Unlock()
			s.hub.Leave(conn.gameID, conn.playerID)
		}
		conn.socket.Close()
	}()

	for {
		_, raw, err := conn.socket.ReadMessage()
		if err != nil {
			return
		}
		s.handleMessage(conn, raw)
	}
}

func (s *Server) handleMessage(conn *connection, raw []byte) {
	var envelope incomingEnvelope
	if err := json.Unmarshal(raw, &envelope); err != nil {
		conn.writeError("malformed message")
		return
	}

	switch envelope.Type {
	case "createTable":
		s.handleTable(conn, raw, s.hub.Create)
	case "joinTable":
		s.handleTable(conn, raw, s.hub.Join)
	case "startGame":
		s.handleStartGame(conn)
	case "placeBid":
		s.handlePlaceBid(conn, raw)
	case "playCard":
		s.handlePlayCard(conn, raw)
	case "chooseTrump":
		s.handleChooseTrump(conn, raw)
	default:
		conn.writeError("unknown message type: " + envelope.Type)
	}
}

func (s *Server) handleTable(conn *connection, raw []byte, enter func(gameID, playerID, playerName string) error) {
	if conn.joined() {
		conn.writeError("already seated at a table")
		return
	}
	var msg tableMessage
	if err := json.Unmarshal(raw, &msg); err != nil {
		conn.writeError("malformed table message")
		return
	}
	msg.GameID = strings.TrimSpace(msg.GameID)
	msg.PlayerName = strings.TrimSpace(msg.PlayerName)
	if msg.GameID == "" || msg.PlayerName == "" {
		conn.writeError("table name and player name are required")
		return
	}

	playerID := newPlayerID()

	// Register the connection before joining: Join publishes state
	// synchronously (and the join that completes the table starts round 1),
	// so the joining player must already be routable or they miss it.
	s.mu.Lock()
	s.conns[playerID] = conn
	s.mu.Unlock()

	if err := enter(msg.GameID, playerID, msg.PlayerName); err != nil {
		s.mu.Lock()
		delete(s.conns, playerID)
		s.mu.Unlock()
		conn.writeError(err.Error())
		return
	}

	conn.gameID = msg.GameID
	conn.playerID = playerID
}

func (s *Server) handleStartGame(conn *connection) {
	if !conn.joined() {
		conn.writeError("join a game first")
		return
	}
	if err := s.hub.Start(conn.gameID, conn.playerID); err != nil {
		conn.writeError(err.Error())
	}
}

func (s *Server) handlePlaceBid(conn *connection, raw []byte) {
	if !conn.joined() {
		conn.writeError("join a game first")
		return
	}
	var msg placeBidMessage
	if err := json.Unmarshal(raw, &msg); err != nil {
		conn.writeError("malformed placeBid message")
		return
	}
	if err := s.hub.PlaceBid(conn.gameID, conn.playerID, msg.Bid); err != nil {
		conn.writeError(err.Error())
	}
}

func (s *Server) handlePlayCard(conn *connection, raw []byte) {
	if !conn.joined() {
		conn.writeError("join a game first")
		return
	}
	var msg playCardMessage
	if err := json.Unmarshal(raw, &msg); err != nil {
		conn.writeError("malformed playCard message")
		return
	}
	if err := s.hub.PlayCard(conn.gameID, conn.playerID, msg.CardID); err != nil {
		conn.writeError(err.Error())
	}
}

func (s *Server) handleChooseTrump(conn *connection, raw []byte) {
	if !conn.joined() {
		conn.writeError("join a game first")
		return
	}
	var msg chooseTrumpMessage
	if err := json.Unmarshal(raw, &msg); err != nil {
		conn.writeError("malformed chooseTrump message")
		return
	}
	if err := s.hub.ChooseTrump(conn.gameID, conn.playerID, domain.Suit(msg.Suit)); err != nil {
		conn.writeError(err.Error())
	}
}

func newPlayerID() string {
	buf := make([]byte, 16)
	if _, err := rand.Read(buf); err != nil {
		log.Fatalf("failed to generate player id: %v", err)
	}
	return hex.EncodeToString(buf)
}
