package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	starter "github.com/acme/ntr-system-starter"
	"github.com/acme/ntr-system-starter/internal/items"
	"github.com/jackc/pgx/v5/pgxpool"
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

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	var svc *items.Service
	if dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL")); dbURL != "" {
		pool, err := pgxpool.New(ctx, dbURL)
		if err != nil {
			log.Fatalf("connect postgres: %v", err)
		}
		defer pool.Close()
		pingCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
		if err := pool.Ping(pingCtx); err != nil {
			cancel()
			log.Fatalf("ping postgres: %v", err)
		}
		cancel()
		svc = items.NewServiceWithPool(pool)
		log.Printf("starter system (%s): PostgreSQL + _ntr.outbox enabled", items.SystemID)
	} else {
		svc = items.NewService()
		log.Printf("starter system (%s): DATABASE_URL unset, running in-memory mode", items.SystemID)
	}

	mux := http.NewServeMux()
	if uiFS := starter.UIDistFS(); uiFS != nil {
		mux.Handle("/_ntr/ui/", http.StripPrefix("/_ntr/ui/", http.FileServer(http.FS(uiFS))))
	}
	mux.Handle("/", svc.Handler())

	srv := &http.Server{
		Addr:              addr,
		Handler:           mux,
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(shutdownCtx)
	}()

	log.Printf("starter system (%s) listening strictly on %s behind ntr-pdp", items.SystemID, addr)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatalf("server exited: %v", err)
	}
}
