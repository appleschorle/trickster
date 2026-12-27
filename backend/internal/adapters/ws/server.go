package ws

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"log/slog"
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

	reasonRemoved      = "removed"
	pendingRemovalKept = 10 * time.Minute
)

type session struct {
	id       string
	conn     *connection
	gameID   string
	playerID string
	removed  bool // removed by the host while offline, not yet told
}

// Lock order: Hub -> Game -> Server.mu. Never call into the Hub while holding mu.
type Server struct {
	hub      *application.Hub
	usage    *slog.Logger
	upgrader websocket.Upgrader

	sessionLimit    *rateLimiter
	tableLimit      *rateLimiter
	connectionLimit *connectionLimiter

	mu       sync.Mutex
	sessions map[string]*session
	seats    map[string]*session
}

func NewServer(usage *slog.Logger, clock application.Clock) *Server {
	s := &Server{
		usage:           usage,
		upgrader:        websocket.Upgrader{HandshakeTimeout: 10 * time.Second},
		sessionLimit:    newRateLimiter(sessionsPerSecond, sessionsBurst),
		tableLimit:      newRateLimiter(tablesPerSecond, tablesBurst),
		connectionLimit: newConnectionLimiter(),
		sessions:        map[string]*session{},
		seats:           map[string]*session{},
	}
	s.hub = application.NewHub(s, s, clock)
	s.hub.SetUsageLogger(usage)
	return s
}

func (s *Server) Register(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/session", s.handleSession)
	mux.HandleFunc("GET /api/ws", s.handleWebSocket)
}

func (s *Server) PublishState(playerID string, view application.View) {
	s.sendTo(playerID, outgoingStateMessage{Type: "state", State: toStateDTO(view)})
}

func (s *Server) PublishReaction(playerID string, event application.ReactionEvent) {
	s.sendTo(playerID, outgoingReactionMessage{
		Type:     "reaction",
		Seq:      event.Seq,
		PlayerID: event.PlayerID,
		Reaction: string(event.Reaction),
	})
}

func (s *Server) seated(playerID string) (*session, *connection, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sess, ok := s.seats[playerID]
	if !ok {
		return nil, nil, false
	}
	return sess, sess.conn, true
}

func (s *Server) sendTo(playerID string, msg any) {
	if _, conn, _ := s.seated(playerID); conn != nil {
		conn.send(msg)
	}
}

// A separate HTTP request because not every browser stores cookies set on a
// websocket handshake response.
func (s *Server) handleSession(w http.ResponseWriter, r *http.Request) {
	if _, ok := sessionID(r); !ok {
		if !s.sessionLimit.allow(limitKey(r)) {
			http.Error(w, "too many requests", http.StatusTooManyRequests)
			return
		}
		id := newID()
		s.usage.Info("session_created", "session", application.AnonymousID(id))
		http.SetCookie(w, &http.Cookie{
			Name:     sessionCookie,
			Value:    id,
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
	key := limitKey(r)
	if !s.connectionLimit.acquire(key) {
		http.Error(w, "too many connections", http.StatusTooManyRequests)
		return
	}
	defer s.connectionLimit.release(key)

	socket, err := s.upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}

	anonymous, opened := application.AnonymousID(id), time.Now()
	s.usage.Info("connection_opened", "session", anonymous)
	defer func() {
		s.usage.Info("connection_closed", "session", anonymous, "duration_s", int(time.Since(opened).Seconds()))
	}()

	conn := newConnection(socket, key)
	go conn.writePump()
	s.attach(id, conn)
	conn.readLoop(func(raw []byte) { s.handleMessage(id, conn, raw) })
	s.detach(id, conn)
	conn.close()
}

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
	var reason string
	if sess.removed {
		sess.removed, reason = false, reasonRemoved
	}
	s.mu.Unlock()

	if previous != nil {
		previous.closeWith(closeReplaced, "opened in another tab")
	}

	if playerID == "" {
		conn.send(outgoingUnseatedMessage{Type: "unseated", Reason: reason})
		return
	}
	if err := s.hub.Reconnect(gameID, playerID); err != nil {
		s.releaseSeat(sess, playerID)
		conn.send(outgoingUnseatedMessage{Type: "unseated"})
	}
}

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

func (s *Server) ReleaseSeats(playerIDs []string) {
	for _, playerID := range playerIDs {
		s.unseat(playerID, "")
	}
}

func (s *Server) unseat(playerID, reason string) {
	sess, conn, ok := s.seated(playerID)
	if !ok {
		return
	}
	s.releaseSeat(sess, playerID)
	if conn != nil {
		conn.send(outgoingUnseatedMessage{Type: "unseated", Reason: reason})
	}
}

// Unlike unseat, keeps an offline player's session so attach can say why the seat is gone.
func (s *Server) removeSeat(playerID string) {
	s.mu.Lock()
	sess, ok := s.seats[playerID]
	if !ok {
		s.mu.Unlock()
		return
	}
	delete(s.seats, playerID)
	sess.gameID, sess.playerID = "", ""
	conn := sess.conn
	if conn == nil {
		sess.removed = true
		time.AfterFunc(pendingRemovalKept, func() { s.forgetIfOffline(sess) })
	}
	s.mu.Unlock()

	if conn != nil {
		conn.send(outgoingUnseatedMessage{Type: "unseated", Reason: reasonRemoved})
	}
}

func (s *Server) forgetIfOffline(sess *session) {
	s.mu.Lock()
	defer s.mu.Unlock()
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
		conn.writeError("rateLimited", "too many messages - slow down")
		return
	}

	var envelope incomingEnvelope
	if err := json.Unmarshal(raw, &envelope); err != nil {
		conn.writeError("malformed", "malformed message")
		return
	}

	switch envelope.Type {
	case "createTable":
		if playerID == "" && !s.tableLimit.allow(conn.limitKey) {
			conn.writeError("tooManyTables", "too many new tables - try again in a minute")
			return
		}
		s.handleTable(sess, conn, playerID, raw, true)
		return
	case "joinTable":
		s.handleTable(sess, conn, playerID, raw, false)
		return
	}

	if playerID == "" {
		conn.writeError("joinFirst", "join a table first")
		return
	}

	var err error
	switch envelope.Type {
	case "leaveTable":
		s.hub.Leave(gameID, playerID)
		s.releaseSeat(sess, playerID)
		conn.send(outgoingUnseatedMessage{Type: "unseated"})
	case "cancelGame":
		var players []string
		if players, err = s.hub.Cancel(gameID, playerID); err == nil {
			for _, id := range players {
				s.unseat(id, "cancelled")
			}
		}
	case "startGame":
		err = s.hub.Start(gameID, playerID)
	case "setReady":
		err = decode(raw, func(msg setReadyMessage) error { return s.hub.SetReady(gameID, playerID, msg.Ready) })
	case "addBot":
		err = s.hub.AddBot(gameID, playerID)
	case "removeBot":
		err = decode(raw, func(msg removeBotMessage) error { return s.hub.RemoveBot(gameID, playerID, msg.PlayerID) })
	case "removePlayer":
		err = decode(raw, func(msg removePlayerMessage) error {
			if err := s.hub.RemovePlayer(gameID, playerID, msg.PlayerID); err != nil {
				return err
			}
			s.removeSeat(msg.PlayerID)
			return nil
		})
	case "moveSeat":
		err = decode(raw, func(msg moveSeatMessage) error { return s.hub.MoveSeat(gameID, playerID, msg.PlayerID, msg.ToIndex) })
	case "shuffleSeats":
		err = s.hub.ShuffleSeats(gameID, playerID)
	case "placeBid":
		err = decode(raw, func(msg placeBidMessage) error { return s.hub.PlaceBid(gameID, playerID, msg.Bid) })
	case "playCard":
		err = decode(raw, func(msg playCardMessage) error { return s.hub.PlayCard(gameID, playerID, msg.CardID) })
	case "chooseTrump":
		err = decode(raw, func(msg chooseTrumpMessage) error { return s.hub.ChooseTrump(gameID, playerID, domain.Suit(msg.Suit)) })
	case "sendReaction":
		err = decode(raw, func(msg sendReactionMessage) error { return s.hub.React(gameID, playerID, msg.Reaction) })
		if errors.Is(err, application.ErrReactionTooSoon) {
			err = nil
		}
	default:
		conn.writeError("unknownType", "unknown message type: "+envelope.Type)
	}
	if err != nil {
		conn.writeAppError(err)
	}
}

func (s *Server) handleTable(sess *session, conn *connection, currentPlayerID string, raw []byte, create bool) {
	if currentPlayerID != "" {
		conn.writeError("alreadySeated", "already seated at a table")
		return
	}
	var msg tableMessage
	if err := json.Unmarshal(raw, &msg); err != nil {
		conn.writeError("malformed", "malformed table message")
		return
	}
	playerName := strings.TrimSpace(msg.PlayerName)

	gameID := application.NewTableCode()
	enter := func(gameID, playerID, playerName string) error {
		open := s.hub.Create
		if msg.Practice {
			open = s.hub.CreatePractice
		}
		return open(gameID, playerID, playerName, msg.Seats, msg.NoMatchingBids)
	}
	if !create {
		code, err := application.NormalizeTableCode(msg.GameID)
		if err != nil {
			conn.writeAppError(err)
			return
		}
		gameID, enter = code, s.hub.Join
	}

	// Entering publishes state synchronously, so the seat must be routable first.
	playerID := newID()
	s.mu.Lock()
	sess.gameID, sess.playerID = gameID, playerID
	s.seats[playerID] = sess
	s.mu.Unlock()

	if err := enter(gameID, playerID, playerName); err != nil {
		s.releaseSeat(sess, playerID)
		conn.writeAppError(err)
	}
}

func decode[T any](raw []byte, handle func(T) error) error {
	var msg T
	if err := json.Unmarshal(raw, &msg); err != nil {
		return err
	}
	return handle(msg)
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
