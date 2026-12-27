package ws

import (
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"trickster-backend/internal/adapters/clock"
)

func TestClientIP(t *testing.T) {
	cases := []struct {
		name, remote, cf, xff, want string
	}{
		{name: "direct ignores headers", remote: "198.51.100.7:4000", cf: "203.0.113.1", xff: "203.0.113.2", want: "198.51.100.7"},
		{name: "cloudflared", remote: "127.0.0.1:5000", cf: "203.0.113.1", xff: "6.6.6.6, 203.0.113.1", want: "203.0.113.1"},
		{name: "dev proxy", remote: "127.0.0.1:5000", xff: "6.6.6.6, 192.168.1.20", want: "192.168.1.20"},
		{name: "garbage cf header", remote: "[::1]:5000", cf: "not-an-ip", xff: "192.168.1.20", want: "192.168.1.20"},
		{name: "loopback without headers", remote: "127.0.0.1:5000", want: "127.0.0.1"},
	}
	for _, c := range cases {
		r := httptest.NewRequest("GET", "/", nil)
		r.RemoteAddr = c.remote
		if c.cf != "" {
			r.Header.Set("CF-Connecting-IP", c.cf)
		}
		if c.xff != "" {
			r.Header.Set("X-Forwarded-For", c.xff)
		}
		if got := clientIP(r); got != c.want {
			t.Errorf("%s: clientIP = %q, want %q", c.name, got, c.want)
		}
	}
}

func TestLimitKey(t *testing.T) {
	cases := []struct {
		name, remote, cf, want string
	}{
		{name: "ipv4", remote: "198.51.100.7:4000", want: "198.51.100.7"},
		{name: "ipv4-mapped", remote: "[::ffff:198.51.100.7]:4000", want: "198.51.100.7"},
		{name: "ipv6", remote: "[2001:db8:1:2:3:4:5:6]:4000", want: "2001:db8:1:2::/64"},
		{name: "ipv6 behind cloudflared", remote: "127.0.0.1:5000", cf: "2001:db8:1:2:ffff::1", want: "2001:db8:1:2::/64"},
		{name: "mapped behind cloudflared", remote: "[::1]:5000", cf: "::ffff:203.0.113.1", want: "203.0.113.1"},
		{name: "zone", remote: "[fe80::1:2%eth0]:4000", want: "fe80::/64"},
		{name: "unparsable", remote: "pipe", want: "pipe"},
		{name: "empty", remote: "", want: ""},
	}
	for _, c := range cases {
		if got := limitKey(requestFrom(c.remote, c.cf)); got != c.want {
			t.Errorf("%s: limitKey = %q, want %q", c.name, got, c.want)
		}
	}
}

func requestFrom(remote, cf string) *http.Request {
	r := httptest.NewRequest("GET", "/", nil)
	r.RemoteAddr = remote
	if cf != "" {
		r.Header.Set("CF-Connecting-IP", cf)
	}
	return r
}

func TestSessionLimitIsSharedAcrossAnIPv6Prefix(t *testing.T) {
	s := NewServer(slog.New(slog.NewTextHandler(io.Discard, nil)), clock.Real{})
	request := func(remote string) int {
		w := httptest.NewRecorder()
		s.handleSession(w, requestFrom(remote, ""))
		return w.Code
	}
	for i := range sessionsBurst {
		if code := request(fmt.Sprintf("[2001:db8::%x]:4000", i+1)); code != http.StatusNoContent {
			t.Fatalf("request %d: %d", i, code)
		}
	}
	if code := request("[2001:db8::ffff]:4000"); code != http.StatusTooManyRequests {
		t.Fatalf("fresh address in a spent /64: %d, want 429", code)
	}
	if code := request("[2001:db8:0:1::1]:4000"); code != http.StatusNoContent {
		t.Fatalf("neighbouring /64: %d, want 204", code)
	}
}

func TestConnectionLimitIsSharedAcrossAnIPv6Prefix(t *testing.T) {
	s := NewServer(slog.New(slog.NewTextHandler(io.Discard, nil)), clock.Real{})
	for i := range maxConnectionsPerIP {
		s.connectionLimit.acquire(limitKey(requestFrom(fmt.Sprintf("[2001:db8::%x]:4000", i+1), "")))
	}
	dial := func(remote string) int {
		r := requestFrom(remote, "")
		r.AddCookie(&http.Cookie{Name: sessionCookie, Value: strings.Repeat("a", 64)})
		w := httptest.NewRecorder()
		s.handleWebSocket(w, r)
		return w.Code
	}
	if code := dial("[2001:db8::ffff]:4000"); code != http.StatusTooManyRequests {
		t.Fatalf("fresh address in a full /64: %d, want 429", code)
	}
	if code := dial("[2001:db8:0:1::1]:4000"); code != http.StatusBadRequest {
		t.Fatalf("neighbouring /64: %d, want to reach the upgrade", code)
	}
}
