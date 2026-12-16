package app

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"connectrpc.com/connect"
	starterv1 "github.com/acme/ntr-system-starter/gen/go/acme/ntr/starter/v1"
)

func TestGetInfo(t *testing.T) {
	svc := NewService(nil)
	res, err := svc.GetInfo(context.Background(), connect.NewRequest(&starterv1.GetInfoRequest{}))
	if err != nil {
		t.Fatalf("GetInfo returned error: %v", err)
	}
	if res.Msg.GetSystemId() != SystemID {
		t.Fatalf("unexpected system_id: got %q, want %q", res.Msg.GetSystemId(), SystemID)
	}
	if res.Msg.GetServerTime() == nil {
		t.Fatalf("expected non-nil server_time")
	}
}

func TestHealthAndReadyProbes(t *testing.T) {
	svc := NewService(nil)
	h := svc.Handler()

	for _, path := range []string{"/healthz", "/readyz"} {
		rec := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, path, nil)
		h.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("%s returned status %d, want 200", path, rec.Code)
		}
	}
}
