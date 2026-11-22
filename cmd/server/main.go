// Command server is the composition root: it wires the websocket adapter
// into an HTTP server. No other file in this repo should import both
// "net/http" and the application package.
package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"trickster-backend/internal/adapters/ws"
)

func main() {
	// Loopback by default: in production the server sits behind a reverse
	// proxy on the same machine and must not be reachable directly, since
	// it trusts that proxy's X-Forwarded-* headers.
	addr := os.Getenv("ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}

	mux := http.NewServeMux()
	ws.NewServer().Register(mux)

	server := &http.Server{
		Addr:              addr,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    16 << 10,
	}

	log.Printf("trickster backend listening on %s", addr)
	if err := server.ListenAndServe(); err != nil {
		log.Fatal(err)
	}
}
