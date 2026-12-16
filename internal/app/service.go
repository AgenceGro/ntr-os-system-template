package app

import (
	"context"
	"net/http"
	"time"

	"connectrpc.com/connect"
	starterv1 "github.com/acme/ntr-system-starter/gen/go/acme/ntr/starter/v1"
	"github.com/acme/ntr-system-starter/gen/go/acme/ntr/starter/v1/starterv1connect"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/net/http2"
	"golang.org/x/net/http2/h2c"
	"google.golang.org/protobuf/types/known/timestamppb"
)

const SystemID = "acme.internal/ntr/starter"

// Service implements acme.ntr.starter.v1.AppService behind the mandatory ntr-pdp sidecar.
type Service struct {
	pool *pgxpool.Pool
}

var _ starterv1connect.AppServiceHandler = (*Service)(nil)

// NewService creates a Starter System service (with optional PostgreSQL pool).
func NewService(pool *pgxpool.Pool) *Service {
	return &Service{pool: pool}
}

// GetInfo returns basic System identity and database connectivity status.
func (s *Service) GetInfo(
	ctx context.Context,
	_ *connect.Request[starterv1.GetInfoRequest],
) (*connect.Response[starterv1.GetInfoResponse], error) {
	dbOK := false
	if s.pool != nil {
		pingCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
		if err := s.pool.Ping(pingCtx); err == nil {
			dbOK = true
		}
		cancel()
	}
	return connect.NewResponse(&starterv1.GetInfoResponse{
		SystemId:          SystemID,
		DatabaseConnected: dbOK,
		ServerTime:        timestamppb.New(time.Now().UTC()),
	}), nil
}

// Handler mounts Connect-RPC routes plus standard Kubernetes /healthz and /readyz probes.
func (s *Service) Handler() http.Handler {
	mux := http.NewServeMux()
	path, handler := starterv1connect.NewAppServiceHandler(s)
	mux.Handle(path, handler)
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok\n"))
	})
	mux.HandleFunc("/readyz", func(w http.ResponseWriter, r *http.Request) {
		if s.pool != nil {
			pingCtx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
			defer cancel()
			if err := s.pool.Ping(pingCtx); err != nil {
				http.Error(w, "database unavailable", http.StatusServiceUnavailable)
				return
			}
		}
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ready\n"))
	})
	return h2c.NewHandler(mux, &http2.Server{})
}
