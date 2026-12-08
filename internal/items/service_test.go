package items

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestStarterItemLifecycleAndKeysetPagination(t *testing.T) {
	svc := NewService()
	seeded := svc.Seed("minimal")
	if seeded != 2 {
		t.Fatalf("expected 2 seeded items, got %d", seeded)
	}

	h := svc.Handler()
	req := httptest.NewRequest(http.MethodPost, "/acme.ntr.starter.items.v1.ItemService/CreateItem",
		bytes.NewBufferString(`{"title":"Ship Phase 5"}`))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}

	var createResp struct {
		Item Item `json:"item"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &createResp); err != nil {
		t.Fatalf("decode create response: %v", err)
	}
	if !strings.HasPrefix(createResp.Item.URN, "ntr://"+SystemID+"/items/") {
		t.Fatalf("unexpected URN: %s", createResp.Item.URN)
	}

	page1, next := svc.List("", 2)
	if len(page1) != 2 || next == "" {
		t.Fatalf("expected 2 items + cursor on page 1, got %d (next=%q)", len(page1), next)
	}
	page2, next2 := svc.List(next, 2)
	if len(page2) != 1 || next2 != "" {
		t.Fatalf("expected 1 remaining item on page 2, got %d (next=%q)", len(page2), next2)
	}
}
