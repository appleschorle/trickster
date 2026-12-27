package ws

import (
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"

	"trickster-backend/internal/adapters/clock"
)

type testClient struct {
	t    *testing.T
	conn *websocket.Conn
}

func newTestServer(t *testing.T) *httptest.Server {
	t.Helper()
	mux := http.NewServeMux()
	NewServer(slog.New(slog.NewTextHandler(io.Discard, nil)), clock.Real{}).Register(mux)
	server := httptest.NewServer(mux)
	t.Cleanup(server.Close)
	return server
}

func newSession(t *testing.T, server *httptest.Server) *http.Cookie {
	t.Helper()
	resp, err := http.Post(server.URL+"/api/session", "", nil)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNoContent || len(resp.Cookies()) != 1 {
		t.Fatalf("session: status %d, %d cookies", resp.StatusCode, len(resp.Cookies()))
	}
	return resp.Cookies()[0]
}

func dial(t *testing.T, server *httptest.Server, cookie *http.Cookie) *testClient {
	t.Helper()
	header := http.Header{"Cookie": {cookie.String()}}
	conn, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(server.URL, "http")+"/api/ws", header)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { conn.Close() })
	return &testClient{t: t, conn: conn}
}

func (c *testClient) send(msg map[string]any) {
	c.t.Helper()
	if err := c.conn.WriteJSON(msg); err != nil {
		c.t.Fatal(err)
	}
}

func (c *testClient) expect(msgType string) map[string]any {
	c.t.Helper()
	c.conn.SetReadDeadline(time.Now().Add(2 * time.Second))
	for {
		var msg map[string]any
		if err := c.conn.ReadJSON(&msg); err != nil {
			c.t.Fatalf("waiting for %q: %v", msgType, err)
		}
		if msg["type"] == msgType {
			return msg
		}
	}
}

func (c *testClient) expectState(match func(state map[string]any) bool) map[string]any {
	c.t.Helper()
	for {
		if state := c.expect("state")["state"].(map[string]any); match(state) {
			return state
		}
	}
}

func TestWebSocketNeedsASession(t *testing.T) {
	server := newTestServer(t)
	_, resp, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(server.URL, "http")+"/api/ws", nil)
	if err == nil || resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("dial without a session: %v", err)
	}
}

func TestCreateJoinAndPlayOverTheProtocol(t *testing.T) {
	server := newTestServer(t)
	host := dial(t, server, newSession(t, server))
	host.expect("unseated")

	host.send(map[string]any{"type": "startGame"})
	if got := host.expect("error"); got["code"] != "joinFirst" || got["message"] != "join a table first" {
		t.Fatalf("unseated startGame: %v", got)
	}

	host.send(map[string]any{"type": "createTable", "playerName": "  Host  ", "seats": 3})
	state := host.expect("state")["state"].(map[string]any)
	code := state["gameId"].(string)
	if state["phase"] != "lobby" || state["players"].([]any)[0].(map[string]any)["name"] != "Host" {
		t.Fatalf("unexpected lobby state %v", state)
	}

	guest := dial(t, server, newSession(t, server))
	guest.expect("unseated")
	guest.send(map[string]any{"type": "joinTable", "gameId": strings.ToLower(code), "playerName": "Guest"})
	guest.expect("state")

	host.send(map[string]any{"type": "addBot"})
	host.send(map[string]any{"type": "startGame"})
	if got := host.expect("error"); got["code"] != "waitReady" || got["message"] != "waiting for everyone to get ready" {
		t.Fatalf("start before ready: %v", got)
	}
	guest.send(map[string]any{"type": "setReady", "ready": true})
	host.expectState(func(state map[string]any) bool { return state["canStart"] == true })
	host.send(map[string]any{"type": "startGame"})
	host.expectState(func(state map[string]any) bool { return state["phase"] != "lobby" })

	host.send(map[string]any{"type": "placeBid", "bid": "two"})
	host.expect("error")
	host.send(map[string]any{"type": "noSuchThing"})
	if got := host.expect("error"); got["code"] != "unknownType" || got["message"] != "unknown message type: noSuchThing" {
		t.Fatalf("unknown type: %v", got)
	}
}

func TestPracticeSkipsTheLobbyOverTheProtocol(t *testing.T) {
	server := newTestServer(t)
	host := dial(t, server, newSession(t, server))
	host.expect("unseated")

	host.send(map[string]any{"type": "createTable", "playerName": "Player", "seats": 3, "practice": true})
	state := host.expect("state")["state"].(map[string]any)
	if state["phase"] == "lobby" || len(state["players"].([]any)) != 3 {
		t.Fatalf("unexpected practice state %v", state)
	}
}

func TestSecondTabReplacesTheFirst(t *testing.T) {
	server := newTestServer(t)
	cookie := newSession(t, server)
	first := dial(t, server, cookie)
	first.expect("unseated")
	second := dial(t, server, cookie)
	second.expect("unseated")

	first.conn.SetReadDeadline(time.Now().Add(2 * time.Second))
	_, _, err := first.conn.ReadMessage()
	var closeErr *websocket.CloseError
	if !errors.As(err, &closeErr) || closeErr.Code != closeReplaced {
		t.Fatalf("first tab got %v, want close %d", err, closeReplaced)
	}
}

func TestHostRemovingAGuestTellsThemAndSurvivesTheirReload(t *testing.T) {
	server := newTestServer(t)
	host := dial(t, server, newSession(t, server))
	host.expect("unseated")
	host.send(map[string]any{"type": "createTable", "playerName": "Host", "seats": 3})
	code := host.expect("state")["state"].(map[string]any)["gameId"]

	cookie := newSession(t, server)
	guest := dial(t, server, cookie)
	guest.expect("unseated")
	guest.send(map[string]any{"type": "joinTable", "gameId": code, "playerName": "Guest"})
	guestID := guest.expect("state")["state"].(map[string]any)["selfPlayerId"]

	host.send(map[string]any{"type": "removePlayer", "playerId": guestID})
	if got := guest.expect("unseated"); got["reason"] != "removed" {
		t.Fatalf("removed guest told %v", got)
	}
	host.expectState(func(state map[string]any) bool { return len(state["players"].([]any)) == 1 })

	reloaded := dial(t, server, cookie)
	if got := reloaded.expect("unseated"); got["reason"] != nil {
		t.Fatalf("reload after removal: %v", got)
	}
}

func TestOfflineRemovedPlayerIsToldOnceOnReturn(t *testing.T) {
	s := NewServer(slog.New(slog.NewTextHandler(io.Discard, nil)), clock.Real{})
	mux := http.NewServeMux()
	s.Register(mux)
	server := httptest.NewServer(mux)
	t.Cleanup(server.Close)

	cookie := newSession(t, server)
	away := &session{id: cookie.Value, gameID: "T", playerID: "p1"}
	s.sessions[cookie.Value] = away
	s.seats["p1"] = away
	s.removeSeat("p1")

	if got := dial(t, server, cookie).expect("unseated"); got["reason"] != "removed" {
		t.Fatalf("first return: %v", got)
	}
	if got := dial(t, server, cookie).expect("unseated"); got["reason"] != nil {
		t.Fatalf("second return: %v", got)
	}
}
