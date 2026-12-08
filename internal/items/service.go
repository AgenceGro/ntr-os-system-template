package items

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"sort"
	"strings"
	"sync"
	"time"

	"connectrpc.com/connect"
	itemsv1 "github.com/acme/ntr-system-starter/gen/go/acme/ntr/starter/items/v1"
	"github.com/acme/ntr-system-starter/gen/go/acme/ntr/starter/items/v1/itemsv1connect"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/net/http2"
	"golang.org/x/net/http2/h2c"
	"google.golang.org/protobuf/proto"
	"google.golang.org/protobuf/types/known/timestamppb"
)

const SystemID = "acme.internal/ntr/starter"

// OutboxRecord captures an emitted Transactional Outbox event (used in memory mode for unit testing
// and persisted to PostgreSQL _ntr.outbox when DATABASE_URL is configured).
type OutboxRecord struct {
	ID            string
	EventType     string
	ResourceURN   string
	EntityVersion uint64
	Payload       []byte
}

// Service implements acme.ntr.starter.items.v1.ItemService behind the ntr-pdp sidecar.
// When initialized with a *pgxpool.Pool, mutations persist to PostgreSQL and atomically insert
// binary Protobuf events into _ntr.outbox inside the same transaction.
// When pool is nil, it falls back to an in-memory store for zero-dependency unit tests.
type Service struct {
	pool        *pgxpool.Pool
	pdpLocalURL string
	httpClient  *http.Client

	mu     sync.RWMutex
	items  map[string]*itemsv1.Item
	outbox []OutboxRecord
}

var _ itemsv1connect.ItemServiceHandler = (*Service)(nil)

// NewService creates an in-memory Starter System service suitable for unit tests and quick smoke runs.
func NewService() *Service {
	return &Service{
		pdpLocalURL: strings.TrimSpace(os.Getenv("NTR_PDP_LOCAL_URL")),
		httpClient:  &http.Client{Timeout: 5 * time.Second},
		items:       make(map[string]*itemsv1.Item),
	}
}

// NewServiceWithPool creates a PostgreSQL-backed Starter System service with atomic _ntr.outbox publishing.
func NewServiceWithPool(pool *pgxpool.Pool) *Service {
	s := NewService()
	s.pool = pool
	return s
}

// NewUUIDv7 generates an RFC 9562 time-ordered UUIDv7 string.
func NewUUIDv7() (uuid.UUID, error) {
	return uuid.NewV7()
}

// ResourceURN builds the canonical NTR-OS Resource URN for an Item.
func ResourceURN(id string) string {
	return "ntr://" + SystemID + "/items/" + id
}

// OutboxSnapshot returns a copy of in-memory emitted outbox records (useful in unit tests).
func (s *Service) OutboxSnapshot() []OutboxRecord {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]OutboxRecord, len(s.outbox))
	copy(out, s.outbox)
	return out
}

// CreateItem persists a new Item and atomically enqueues an ItemCreatedEvent into _ntr.outbox.
func (s *Service) CreateItem(
	ctx context.Context,
	req *connect.Request[itemsv1.CreateItemRequest],
) (*connect.Response[itemsv1.CreateItemResponse], error) {
	title := strings.TrimSpace(req.Msg.GetTitle())
	if title == "" {
		return nil, connect.NewError(connect.CodeInvalidArgument, errors.New("title is required"))
	}

	itemID, err := NewUUIDv7()
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, fmt.Errorf("generate uuidv7: %w", err))
	}
	now := time.Now().UTC()
	item := &itemsv1.Item{
		Id:        itemID.String(),
		Title:     title,
		Status:    "ACTIVE",
		Version:   1,
		CreatedAt: timestamppb.New(now),
	}

	event := &itemsv1.ItemCreatedEvent{
		ItemId:  item.Id,
		ItemUrn: ResourceURN(item.Id),
		Title:   item.Title,
	}
	payload, err := proto.Marshal(event)
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, fmt.Errorf("marshal ItemCreatedEvent: %w", err))
	}

	eventID, err := NewUUIDv7()
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, fmt.Errorf("generate event uuidv7: %w", err))
	}
	eventType := string(event.ProtoReflect().Descriptor().FullName())
	actorSub := strings.TrimSpace(req.Header().Get("X-Ntr-Principal-Id"))
	traceParent := strings.TrimSpace(req.Header().Get("Traceparent"))

	if s.pool != nil {
		if err := s.insertItemWithOutbox(ctx, itemID, item, now, eventID, eventType, actorSub, traceParent, payload); err != nil {
			return nil, connect.NewError(connect.CodeInternal, err)
		}
	} else {
		s.mu.Lock()
		s.items[item.Id] = proto.Clone(item).(*itemsv1.Item)
		s.outbox = append(s.outbox, OutboxRecord{
			ID:            eventID.String(),
			EventType:     eventType,
			ResourceURN:   ResourceURN(item.Id),
			EntityVersion: item.Version,
			Payload:       payload,
		})
		s.mu.Unlock()
	}

	return connect.NewResponse(&itemsv1.CreateItemResponse{Item: item}), nil
}

func (s *Service) insertItemWithOutbox(
	ctx context.Context,
	itemID uuid.UUID,
	item *itemsv1.Item,
	createdAt time.Time,
	eventID uuid.UUID,
	eventType, actorSub, traceParent string,
	payload []byte,
) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	if _, err := tx.Exec(ctx,
		`INSERT INTO items (id, title, status, version, created_at) VALUES ($1, $2, $3, $4, $5)`,
		itemID, item.Title, item.Status, int64(item.Version), createdAt,
	); err != nil {
		return fmt.Errorf("insert item: %w", err)
	}

	// Standardized NTR-OS Transactional Outbox insert (polled by ntr-outbox-relay -> NATS JetStream).
	if _, err := tx.Exec(ctx,
		`INSERT INTO _ntr.outbox (id, event_type, resource_urn, entity_version, actor_sub, obo_act_sub, payload, trace_parent)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		eventID, eventType, ResourceURN(item.Id), int64(item.Version), actorSub, "", payload, traceParent,
	); err != nil {
		return fmt.Errorf("insert _ntr.outbox: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit tx: %w", err)
	}
	return nil
}

// ListItems returns Items ordered by UUIDv7 using keyset cursor pagination (ADR-23).
func (s *Service) ListItems(
	ctx context.Context,
	req *connect.Request[itemsv1.ListItemsRequest],
) (*connect.Response[itemsv1.ListItemsResponse], error) {
	pageSize := int(req.Msg.GetPageSize())
	if pageSize <= 0 || pageSize > 100 {
		pageSize = 25
	}
	cursor := strings.TrimSpace(req.Msg.GetCursor())

	if s.pool != nil {
		list, next, err := s.listItemsPostgres(ctx, cursor, pageSize)
		if err != nil {
			return nil, connect.NewError(connect.CodeInternal, err)
		}
		return connect.NewResponse(&itemsv1.ListItemsResponse{
			Items:      list,
			NextCursor: next,
		}), nil
	}

	s.mu.RLock()
	all := make([]*itemsv1.Item, 0, len(s.items))
	for _, it := range s.items {
		if cursor == "" || it.Id > cursor {
			all = append(all, proto.Clone(it).(*itemsv1.Item))
		}
	}
	s.mu.RUnlock()

	sort.Slice(all, func(i, j int) bool { return all[i].Id < all[j].Id })
	var next string
	if len(all) > pageSize {
		next = all[pageSize-1].Id
		all = all[:pageSize]
	}
	return connect.NewResponse(&itemsv1.ListItemsResponse{
		Items:      all,
		NextCursor: next,
	}), nil
}

func (s *Service) listItemsPostgres(ctx context.Context, cursor string, pageSize int) ([]*itemsv1.Item, string, error) {
	limit := pageSize + 1
	var (
		rows interface {
			Next() bool
			Scan(dest ...any) error
			Close()
			Err() error
		}
		err error
	)
	if cursor == "" {
		rows, err = s.pool.Query(ctx,
			`SELECT id::text, title, status, version, created_at FROM items ORDER BY id ASC LIMIT $1`,
			limit,
		)
	} else {
		cursorUID, parseErr := uuid.Parse(cursor)
		if parseErr != nil {
			return nil, "", fmt.Errorf("invalid cursor uuid: %w", parseErr)
		}
		rows, err = s.pool.Query(ctx,
			`SELECT id::text, title, status, version, created_at FROM items WHERE id > $1 ORDER BY id ASC LIMIT $2`,
			cursorUID, limit,
		)
	}
	if err != nil {
		return nil, "", fmt.Errorf("query items: %w", err)
	}
	defer rows.Close()

	var result []*itemsv1.Item
	for rows.Next() {
		var (
			id, title, status string
			version           int64
			createdAt         time.Time
		)
		if err := rows.Scan(&id, &title, &status, &version, &createdAt); err != nil {
			return nil, "", fmt.Errorf("scan item: %w", err)
		}
		result = append(result, &itemsv1.Item{
			Id:        id,
			Title:     title,
			Status:    status,
			Version:   uint64(version),
			CreatedAt: timestamppb.New(createdAt.UTC()),
		})
	}
	if err := rows.Err(); err != nil {
		return nil, "", fmt.Errorf("iterate items: %w", err)
	}

	var next string
	if len(result) > pageSize {
		next = result[pageSize-1].Id
		result = result[:pageSize]
	}
	return result, next, nil
}

// AuthorizeResource demonstrates a Phase 2 localhost PDP resource-attribute check (ADR-21)
// against the co-located ntr-pdp sidecar when NTR_PDP_LOCAL_URL is configured.
func (s *Service) AuthorizeResource(ctx context.Context, internalJWT, permission, resourceURN string, attrs map[string]any) error {
	if s.pdpLocalURL == "" || internalJWT == "" {
		return nil
	}
	body, err := json.Marshal(map[string]any{
		"internalJwt": internalJWT,
		"permission":  permission,
		"target": map[string]any{
			"resourceUrn": resourceURN,
			"attributes":  attrs,
		},
	})
	if err != nil {
		return err
	}
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost,
		strings.TrimRight(s.pdpLocalURL, "/")+"/ntr.core.pdp.v1.PdpService/AuthorizeResource",
		bytes.NewReader(body),
	)
	if err != nil {
		return err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	resp, err := s.httpClient.Do(httpReq)
	if err != nil {
		return fmt.Errorf("pdp authorize resource: %w", err)
	}
	defer resp.Body.Close()

	var out struct {
		Allowed    bool   `json:"allowed"`
		DenyReason string `json:"denyReason"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		return fmt.Errorf("decode pdp response: %w", err)
	}
	if !out.Allowed {
		return connect.NewError(connect.CodePermissionDenied, fmt.Errorf("pdp denied %s on %s: %s", permission, resourceURN, out.DenyReason))
	}
	return nil
}

// Seed populates deterministic sample data for local development (ADR-14).
func (s *Service) Seed(ctx context.Context, profile string) (int, error) {
	titles := []string{"Starter Welcome Item", "Review Policies & Roles"}
	if profile == "realistic" {
		titles = append(titles, "Verify Transactional Outbox Relay", "Publish First Multi-Arch Release")
	}
	created := 0
	for _, t := range titles {
		if _, err := s.CreateItem(ctx, connect.NewRequest(&itemsv1.CreateItemRequest{Title: t})); err != nil {
			return created, err
		}
		created++
	}
	return created, nil
}

// Handler mounts health probes, binary Connect-RPC ItemService, and the ADR-14 SeedService hook
// over h2c (HTTP/2 cleartext + HTTP/1.1) for seamless communication behind ntr-pdp.
func (s *Service) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	mux.HandleFunc("/readyz", func(w http.ResponseWriter, r *http.Request) {
		if s.pool != nil {
			pingCtx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
			defer cancel()
			if err := s.pool.Ping(pingCtx); err != nil {
				http.Error(w, "postgres not ready: "+err.Error(), http.StatusServiceUnavailable)
				return
			}
		}
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ready"))
	})

	itemPath, itemHandler := itemsv1connect.NewItemServiceHandler(s)
	mux.Handle(itemPath, itemHandler)

	mux.HandleFunc("/ntr.dev.v1.SeedService/Seed", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Profile string `json:"profile"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		n, err := s.Seed(r.Context(), req.Profile)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"seeded": n})
	})
	return h2c.NewHandler(mux, &http2.Server{})
}
