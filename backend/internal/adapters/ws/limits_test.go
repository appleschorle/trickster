package ws

import (
	"net/http/httptest"
	"testing"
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
