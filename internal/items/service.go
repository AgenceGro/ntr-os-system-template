package items

import (
	"crypto/rand"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"
)

const SystemID = "acme.internal/ntr/starter"

// Item represents a starter domain resource identified by a mandatory UUIDv7.
type Item struct {
	ID        string    `json:"id"`
	URN       string    `json:"urn"`
	Title     string    `json:"title"`
	Status    string    `json:"status"`
	Version   uint64    `json:"version"`
	CreatedAt time.Time `json:"created_at"`
}

// Service implements the Starter System domain logic behind the ntr-pdp sidecar.
// In production Systems, wire generated Connect-RPC stubs (`buf generate`) and
// PostgreSQL transactions + `ntr.PublishOutbox` here.
type Service struct {
	mu    sync.RWMutex
	items map[string]Item
}

func NewService() *Service {
	return &Service{
		items: make(map[string]Item),
	}
}

// NewUUIDv7 generates an RFC 9562 time-ordered UUIDv7 string without external dependencies.
func NewUUIDv7() string {
	var b [16]byte
	ms := uint64(time.Now().UTC().UnixMilli())
	b[0] = byte(ms >> 40)
	b[1] = byte(ms >> 32)
	b[2] = byte(ms >> 24)
	b[3] = byte(ms >> 16)
	b[4] = byte(ms >> 8)
	b[5] = byte(ms)
	_, _ = rand.Read(b[6:])
	b[6] = (b[6] & 0x0f) | 0x70 // version 7
	b[8] = (b[8] & 0x3f) | 0x80 // RFC 4122 variant
	_ = binary.BigEndian        // keep stdlib encoding/binary explicit for future cursor encoding
	out := make([]byte, 36)
	hex.Encode(out[0:8], b[0:4])
	out[8] = '-'
	hex.Encode(out[9:13], b[4:6])
	out[13] = '-'
	hex.Encode(out[14:18], b[6:8])
	out[18] = '-'
	hex.Encode(out[19:23], b[8:10])
	out[23] = '-'
	hex.Encode(out[24:36], b[10:16])
	return string(out)
}

func (s *Service) Create(title string) (Item, error) {
	title = strings.TrimSpace(title)
	if title == "" {
		return Item{}, errors.New("title is required")
	}
	id := NewUUIDv7()
	item := Item{
		ID:        id,
		URN:       "ntr://" + SystemID + "/items/" + id,
		Title:     title,
		Status:    "ACTIVE",
		Version:   1,
		CreatedAt: time.Now().UTC(),
	}
	s.mu.Lock()
	s.items[id] = item
	s.mu.Unlock()
	return item, nil
}

func (s *Service) List(cursor string, pageSize int) ([]Item, string) {
	if pageSize <= 0 || pageSize > 100 {
		pageSize = 25
	}
	s.mu.RLock()
	all := make([]Item, 0, len(s.items))
	for _, it := range s.items {
		if cursor == "" || it.ID > cursor {
			all = append(all, it)
		}
	}
	s.mu.RUnlock()

	sort.Slice(all, func(i, j int) bool { return all[i].ID < all[j].ID })
	if len(all) > pageSize {
		next := all[pageSize-1].ID
		return all[:pageSize], next
	}
	return all, ""
}

func (s *Service) Seed(profile string) int {
	titles := []string{"Starter Welcome Item", "Review Policies & Roles"}
	if profile == "realistic" {
		titles = append(titles, "Connect PostgreSQL Outbox", "Publish First Multi-Arch Release")
	}
	created := 0
	for _, t := range titles {
		if _, err := s.Create(t); err == nil {
			created++
		}
	}
	return created
}

// Handler mounts health probes, starter ItemService RPCs, and the ADR-14 SeedService hook.
func (s *Service) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	mux.HandleFunc("/readyz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ready"))
	})
	mux.HandleFunc("/acme.ntr.starter.items.v1.ItemService/CreateItem", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		var req struct {
			Title string `json:"title"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "invalid request body", http.StatusBadRequest)
			return
		}
		item, err := s.Create(req.Title)
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"item": item})
	})
	mux.HandleFunc("/acme.ntr.starter.items.v1.ItemService/ListItems", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Cursor   string `json:"cursor"`
			PageSize int    `json:"page_size"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		list, next := s.List(req.Cursor, req.PageSize)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"items": list, "next_cursor": next})
	})
	mux.HandleFunc("/ntr.dev.v1.SeedService/Seed", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Profile string `json:"profile"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		n := s.Seed(req.Profile)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"seeded": n})
	})
	return mux
}
