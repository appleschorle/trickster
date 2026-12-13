package main

import (
	"io"
	"log"
	"log/slog"
	"net/http"
	"os"
	"time"

	"trickster-backend/internal/adapters/clock"
	"trickster-backend/internal/adapters/web"
	"trickster-backend/internal/adapters/ws"
)

func main() {
	// Loopback only: the server trusts forwarding headers from loopback (cloudflared).
	addr := os.Getenv("ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}

	usageOut, err := usageWriter(os.Getenv("TRICKSTER_USAGE_LOG"))
	if err != nil {
		log.Fatalf("usage log: %v", err)
	}
	usage := slog.New(slog.NewJSONHandler(usageOut, nil)).With("log", "usage")

	mux := http.NewServeMux()
	ws.NewServer(usage, clock.Real{}).Register(mux)
	mux.Handle("/", web.Handler())

	server := &http.Server{
		Addr:              addr,
		Handler:           web.WithSecurityHeaders(mux),
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    16 << 10,
	}

	log.Printf("trickster listening on %s", addr)
	if err := server.ListenAndServe(); err != nil {
		log.Fatal(err)
	}
}

func usageWriter(path string) (io.Writer, error) {
	switch path {
	case "":
		return os.Stderr, nil
	case "off":
		return io.Discard, nil
	}
	return os.OpenFile(path, os.O_WRONLY|os.O_APPEND|os.O_CREATE, 0o640)
}
