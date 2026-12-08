package main

import (
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/acme/ntr-system-starter/internal/items"
)

func main() {
	// NTR-OS Security Invariant: System containers MUST bind strictly to 127.0.0.1
	// so every external request passes through the mandatory ntr-pdp sidecar.
	addr := os.Getenv("NTR_BIND_ADDR")
	if addr == "" {
		addr = "127.0.0.1:9090"
	}
	if !strings.HasPrefix(addr, "127.0.0.1:") && !strings.HasPrefix(addr, "localhost:") {
		log.Fatalf("refusing non-loopback bind address %q (NTR-OS systems must bind to 127.0.0.1)", addr)
	}

	svc := items.NewService()
	srv := &http.Server{
		Addr:              addr,
		Handler:           svc.Handler(),
		ReadHeaderTimeout: 10 * time.Second,
	}
	log.Printf("starter system (%s) listening strictly on %s behind ntr-pdp", items.SystemID, addr)
	if err := srv.ListenAndServe(); err != nil {
		log.Fatalf("server exited: %v", err)
	}
}
