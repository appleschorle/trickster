package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"trickster-backend/internal/adapters/ws"
)

func main() {
	// Loopback only: the server trusts the reverse proxy's X-Forwarded-* headers.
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
