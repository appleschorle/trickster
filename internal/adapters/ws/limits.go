package ws

import (
	"math"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

// Abuse limits. Clients behind one NAT (a school, an office) share an IP,
// so per-IP limits are generous enough for a few tables' worth of players.
const (
	sessionsPerSecond = 1.0
	sessionsBurst     = 20

	tablesPerSecond = 1.0 / 30
	tablesBurst     = 5

	messagesPerSecond = 10.0
	messagesBurst     = 30

	maxConnectionsPerIP = 20
	maxConnections      = 2000
)

// bucket is a token bucket: it holds up to burst tokens, refills at
// perSecond, and each allowed action spends one.
type bucket struct {
	tokens float64
	last   time.Time
}

func newBucket(burst float64) bucket {
	return bucket{tokens: burst, last: time.Now()}
}

func (b *bucket) take(perSecond, burst float64) bool {
	now := time.Now()
	b.tokens = math.Min(burst, b.tokens+now.Sub(b.last).Seconds()*perSecond)
	b.last = now
	if b.tokens < 1 {
		return false
	}
	b.tokens--
	return true
}

// rateLimiter keeps one bucket per key (client IP).
type rateLimiter struct {
	perSecond float64
	burst     float64

	mu      sync.Mutex
	buckets map[string]*bucket
}

func newRateLimiter(perSecond, burst float64) *rateLimiter {
	l := &rateLimiter{perSecond: perSecond, burst: burst, buckets: map[string]*bucket{}}
	go l.pruneLoop()
	return l
}

func (l *rateLimiter) allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	b, ok := l.buckets[key]
	if !ok {
		fresh := newBucket(l.burst)
		b = &fresh
		l.buckets[key] = b
	}
	return b.take(l.perSecond, l.burst)
}

// pruneLoop forgets buckets that have refilled completely, which are
// indistinguishable from new ones, so the map doesn't grow forever.
func (l *rateLimiter) pruneLoop() {
	refill := time.Duration(l.burst / l.perSecond * float64(time.Second))
	for range time.Tick(time.Minute) {
		l.mu.Lock()
		for key, b := range l.buckets {
			if time.Since(b.last) >= refill {
				delete(l.buckets, key)
			}
		}
		l.mu.Unlock()
	}
}

// connectionLimiter caps concurrent connections, per IP and overall.
type connectionLimiter struct {
	mu     sync.Mutex
	total  int
	perKey map[string]int
}

func newConnectionLimiter() *connectionLimiter {
	return &connectionLimiter{perKey: map[string]int{}}
}

func (c *connectionLimiter) acquire(key string) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.total >= maxConnections || c.perKey[key] >= maxConnectionsPerIP {
		return false
	}
	c.total++
	c.perKey[key]++
	return true
}

func (c *connectionLimiter) release(key string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.total--
	if c.perKey[key]--; c.perKey[key] <= 0 {
		delete(c.perKey, key)
	}
}

// clientIP is the address limits are keyed on. The server is meant to sit
// behind a reverse proxy on the same machine, so for loopback connections
// it trusts the last X-Forwarded-For entry - the one that proxy appended.
// Without a proxy header (e.g. the Vite dev proxy) every client counts as
// the loopback address.
func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	if ip := net.ParseIP(host); ip == nil || !ip.IsLoopback() {
		return host
	}

	forwarded := strings.Join(r.Header.Values("X-Forwarded-For"), ",")
	if forwarded == "" {
		return host
	}
	parts := strings.Split(forwarded, ",")
	if last := strings.TrimSpace(parts[len(parts)-1]); last != "" {
		return last
	}
	return host
}
