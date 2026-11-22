package ws

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"

	"trickster-backend/internal/application"
	"trickster-backend/internal/domain"
)

const (
	sessionCookie = "trickster_session"
	sessionMaxAge = 30 * 24 * 60 * 60
)

// session is one browser, identified by an HttpOnly cookie. It outlives
// any single connection: the seat it holds is what lets a player come back
// after a refresh or a dropped network. Accounts can later replace how a
// session is identified without changing how seats are tracked.
type session struct {
	id       string
	conn     *connection // current connection, nil while disconnected
	gameID   string
	playerID string // "" when not seated
}

// Server is the inbound adapter: it hands out sessions, upgrades HTTP
// connections to websockets, translates wire messages into Hub calls, and -
// as the application layer's Publisher - routes each player's View to the
// connection currently holding their seat.
//
// Lock order: Hub -> Game -> Server.mu. Server never calls into the Hub
// while holding mu.
type Server struct {
	hub *application.Hub
	// The Upgrader keeps gorilla's default same-origin check: the frontend
	// reaches us through a proxy on its own origin.
	upgrader websocket.Upgrader

	sessionLimit    *rateLimiter
	tableLimit      *rateLimiter
	connectionLimit *connectionLimiter

	mu       sync.Mutex
	sessions map[string]*session // session id -> session (connected or seated)
	seats    map[string]*session // player id -> session
}

func NewServer() *Server {
	s := &Server{
		upgrader:        websocket.Upgrader{HandshakeTimeout: 10 * time.Second},
		sessionLimit:    newRateLimiter(sessionsPerSecond, sessionsBurst),
		tableLimit:      newRateLimiter(tablesPerSecond, tablesBurst),
		connectionLimit: newConnectionLimiter(),
		sessions:        map[string]*session{},
		seats:           map[string]*session{},
	}
	s.hub = application.NewHub(s)
	return s
}

func (s *Server) Register(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/session", s.handleSession)
	mux.HandleFunc("GET /api/ws", s.handleWebSocket)
}

func (s *Server) PublishState(playerID string, view application.View) {
	s.mu.Lock()
	var conn *connection
	if sess, ok := s.seats[playerID]; ok {
		conn = sess.conn
	}
	s.mu.Unlock()

	if conn != nil {
		conn.send(outgoingStateMessage{Type: "state", State: toStateDTO(view)})
	}
}

// handleSession makes sure the browser has a session cookie. It is a plain
// HTTP request because not every browser stores cookies set on a
// websocket handshake response.
func (s *Server) handleSession(w http.ResponseWriter, r *http.Request) {
	if _, ok := sessionID(r); !ok {
		if !s.sessionLimit.allow(clientIP(r)) {
			http.Error(w, "too many requests", http.StatusTooManyRequests)
			return
		}
		http.SetCookie(w, &http.Cookie{
			Name:     sessionCookie,
			Value:    newID(),
			Path:     "/",
			MaxAge:   sessionMaxAge,
			HttpOnly: true,
			Secure:   r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https",
			SameSite: http.SameSiteStrictMode,
		})
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleWebSocket(w http.ResponseWriter, r *http.Request) {
	id, ok := sessionID(r)
	if !ok {
		http.Error(w, "missing session", http.StatusUnauthorized)
		return
	}
	ip := clientIP(r)
	if !s.connectionLimit.acquire(ip) {
		http.Error(w, "too many connections", http.StatusTooManyRequests)
		return
	}
	defer s.connectionLimit.release(ip)

	socket, err := s.upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}

	conn := newConnection(socket, ip)
	go conn.writePump()
	s.attach(id, conn)
	conn.readLoop(func(raw []byte) { s.handleMessage(id, conn, raw) })
	s.detach(id, conn)
	conn.close()
}

// attach makes conn the session's current connection, closing any older
// one, and puts the player back in their seat if they still have one.
func (s *Server) attach(id string, conn *connection) {
	s.mu.Lock()
	sess, ok := s.sessions[id]
	if !ok {
		sess = &session{id: id}
		s.sessions[id] = sess
	}
	previous := sess.conn
	sess.conn = conn
	gameID, playerID := sess.gameID, sess.playerID
	s.mu.Unlock()

	if previous != nil {
		previous.closeWith(closeReplaced, "opened in another tab")
	}

	if playerID == "" {
		conn.send(outgoingUnseatedMessage{Type: "unseated"})
		return
	}
	if err := s.hub.Reconnect(gameID, playerID); err != nil {
		s.releaseSeat(sess, playerID)
		conn.send(outgoingUnseatedMessage{Type: "unseated"})
	}
}

// detach runs when a connection ends. If it was still the session's
// current connection, the player is marked disconnected but keeps their
// seat.
func (s *Server) detach(id string, conn *connection) {
	s.mu.Lock()
	sess, ok := s.sessions[id]
	if !ok || sess.conn != conn {
		s.mu.Unlock()
		return
	}
	sess.conn = nil
	gameID, playerID := sess.gameID, sess.playerID
	if playerID == "" {
		delete(s.sessions, id)
	}
	s.mu.Unlock()

	if playerID != "" {
		s.hub.Disconnect(gameID, playerID)
	}
}

// seat returns the session's seat if conn is still its current connection.
func (s *Server) seat(id string, conn *connection) (sess *session, gameID, playerID string, ok bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sess, found := s.sessions[id]
	if !found || sess.conn != conn {
		return nil, "", "", false
	}
	return sess, sess.gameID, sess.playerID, true
}

func (s *Server) releaseSeat(sess *session, playerID string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.seats, playerID)
	if sess.playerID == playerID {
		sess.gameID, sess.playerID = "", ""
	}
	if sess.conn == nil && sess.playerID == "" {
		delete(s.sessions, sess.id)
	}
}

func (s *Server) handleMessage(id string, conn *connection, raw []byte) {
	sess, gameID, playerID, ok := s.seat(id, conn)
	if !ok {
		return
	}
	if !conn.limit.take(messagesPerSecond, messagesBurst) {
		conn.writeError("too many messages - slow down")
		return
	}

	var envelope incomingEnvelope
	if err := json.Unmarshal(raw, &envelope); err != nil {
		conn.writeError("malformed message")
		return
	}

	switch envelope.Type {
	case "createTable":
		if playerID == "" && !s.tableLimit.allow(conn.ip) {
			conn.writeError("too many new tables - try again in a minute")
			return
		}
		s.handleTable(sess, conn, playerID, raw, true)
		return
	case "joinTable":
		s.handleTable(sess, conn, playerID, raw, false)
		return
	}

	if playerID == "" {
		conn.writeError("join a table first")
		return
	}

	var err error
	switch envelope.Type {
	case "leaveTable":
		s.hub.Leave(gameID, playerID)
		s.releaseSeat(sess, playerID)
		conn.send(outgoingUnseatedMessage{Type: "unseated"})
	case "startGame":
		err = s.hub.Start(gameID, playerID)
	case "placeBid":
		var msg placeBidMessage
		if err = json.Unmarshal(raw, &msg); err == nil {
			err = s.hub.PlaceBid(gameID, playerID, msg.Bid)
		}
	case "playCard":
		var msg playCardMessage
		if err = json.Unmarshal(raw, &msg); err == nil {
			err = s.hub.PlayCard(gameID, playerID, msg.CardID)
		}
	case "chooseTrump":
		var msg chooseTrumpMessage
		if err = json.Unmarshal(raw, &msg); err == nil {
			err = s.hub.ChooseTrump(gameID, playerID, domain.Suit(msg.Suit))
		}
	default:
		conn.writeError("unknown message type: " + envelope.Type)
	}
	if err != nil {
		conn.writeError(err.Error())
	}
}

// handleTable seats the session at a new table (create) or an existing
// one (join, by the code the player typed or followed a link with).
func (s *Server) handleTable(sess *session, conn *connection, currentPlayerID string, raw []byte, create bool) {
	if currentPlayerID != "" {
		conn.writeError("already seated at a table")
		return
	}
	var msg tableMessage
	if err := json.Unmarshal(raw, &msg); err != nil {
		conn.writeError("malformed table message")
		return
	}
	playerName := strings.TrimSpace(msg.PlayerName)

	gameID := application.NewTableCode()
	enter := s.hub.Create
	if !create {
		code, err := application.NormalizeTableCode(msg.GameID)
		if err != nil {
			conn.writeError(err.Error())
			return
		}
		gameID, enter = code, s.hub.Join
	}

	// Claim the seat before entering: entering publishes state
	// synchronously, so the player must already be routable.
	playerID := newID()
	s.mu.Lock()
	sess.gameID, sess.playerID = gameID, playerID
	s.seats[playerID] = sess
	s.mu.Unlock()

	if err := enter(gameID, playerID, playerName); err != nil {
		s.releaseSeat(sess, playerID)
		conn.writeError(err.Error())
	}
}

func sessionID(r *http.Request) (string, bool) {
	cookie, err := r.Cookie(sessionCookie)
	if err != nil || len(cookie.Value) != 64 {
		return "", false
	}
	if _, err := hex.DecodeString(cookie.Value); err != nil {
		return "", false
	}
	return cookie.Value, true
}

func newID() string {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		log.Fatalf("failed to generate id: %v", err)
	}
	return hex.EncodeToString(buf)
}
