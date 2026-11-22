// Command server is the composition root: it wires the websocket adapter
// into an HTTP server. No other file in this repo should import both
// "net/http" and the application package.
package main

import (
	"log"
	"net/http"
	"os"

	"trickster-backend/internal/adapters/ws"
)

func main() {
	addr := os.Getenv("PORT")
	if addr == "" {
		addr = "8080"
	}

	mux := http.NewServeMux()
	ws.NewServer().Register(mux)

	log.Printf("trickster backend listening on :%s", addr)
	if err := http.ListenAndServe(":"+addr, mux); err != nil {
		log.Fatal(err)
	}
}
