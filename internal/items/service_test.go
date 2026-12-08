package items

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"connectrpc.com/connect"
	itemsv1 "github.com/acme/ntr-system-starter/gen/go/acme/ntr/starter/items/v1"
	"github.com/acme/ntr-system-starter/gen/go/acme/ntr/starter/items/v1/itemsv1connect"
	"github.com/jackc/pgx/v5/pgxpool"
	"google.golang.org/protobuf/proto"
)

func TestStarterItemConnectRPCLifecycleAndOutbox(t *testing.T) {
	svc := NewService()
	seeded, err := svc.Seed(context.Background(), "minimal")
	if err != nil {
		t.Fatalf("seed minimal: %v", err)
	}
	if seeded != 2 {
		t.Fatalf("expected 2 seeded items, got %d", seeded)
	}

	ts := httptest.NewServer(svc.Handler())
	defer ts.Close()

	// Exercise real binary Protobuf Connect-RPC transport end-to-end.
	client := itemsv1connect.NewItemServiceClient(http.DefaultClient, ts.URL)

	createResp, err := client.CreateItem(context.Background(), connect.NewRequest(&itemsv1.CreateItemRequest{
		Title: "Ship Phase 8",
	}))
	if err != nil {
		t.Fatalf("CreateItem RPC failed: %v", err)
	}
	item := createResp.Msg.GetItem()
	if item.GetId() == "" || item.GetTitle() != "Ship Phase 8" || item.GetStatus() != "ACTIVE" {
		t.Fatalf("unexpected created item: %+v", item)
	}
	if !strings.HasPrefix(ResourceURN(item.GetId()), "ntr://"+SystemID+"/items/") {
		t.Fatalf("unexpected URN: %s", ResourceURN(item.GetId()))
	}

	// Verify atomic binary Protobuf ItemCreatedEvent was enqueued in outbox.
	outbox := svc.OutboxSnapshot()
	if len(outbox) != 3 {
		t.Fatalf("expected 3 outbox events (2 seeded + 1 created), got %d", len(outbox))
	}
	lastEvt := outbox[len(outbox)-1]
	if lastEvt.EventType != "acme.ntr.starter.items.v1.ItemCreatedEvent" {
		t.Fatalf("unexpected outbox event type: %s", lastEvt.EventType)
	}
	var decoded itemsv1.ItemCreatedEvent
	if err := proto.Unmarshal(lastEvt.Payload, &decoded); err != nil {
		t.Fatalf("unmarshal binary outbox payload: %v", err)
	}
	if decoded.GetItemId() != item.GetId() || decoded.GetTitle() != "Ship Phase 8" {
		t.Fatalf("decoded outbox event mismatch: %+v", &decoded)
	}

	// Verify UUIDv7 keyset cursor pagination over binary Connect-RPC.
	page1, err := client.ListItems(context.Background(), connect.NewRequest(&itemsv1.ListItemsRequest{
		PageSize: 2,
	}))
	if err != nil {
		t.Fatalf("ListItems page 1: %v", err)
	}
	if len(page1.Msg.GetItems()) != 2 || page1.Msg.GetNextCursor() == "" {
		t.Fatalf("expected 2 items + cursor on page 1, got %d (next=%q)", len(page1.Msg.GetItems()), page1.Msg.GetNextCursor())
	}

	page2, err := client.ListItems(context.Background(), connect.NewRequest(&itemsv1.ListItemsRequest{
		Cursor:   page1.Msg.GetNextCursor(),
		PageSize: 2,
	}))
	if err != nil {
		t.Fatalf("ListItems page 2: %v", err)
	}
	if len(page2.Msg.GetItems()) != 1 || page2.Msg.GetNextCursor() != "" {
		t.Fatalf("expected 1 remaining item on page 2, got %d (next=%q)", len(page2.Msg.GetItems()), page2.Msg.GetNextCursor())
	}
}

func TestPostgresAtomicOutboxWhenConfigured(t *testing.T) {
	dbURL := strings.TrimSpace(os.Getenv("TEST_DATABASE_URL"))
	if dbURL == "" {
		t.Skip("TEST_DATABASE_URL not set; skipping live PostgreSQL outbox test")
	}

	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		t.Fatalf("pgxpool.New: %v", err)
	}
	defer pool.Close()

	svc := NewServiceWithPool(pool)
	resp, err := svc.CreateItem(ctx, connect.NewRequest(&itemsv1.CreateItemRequest{
		Title: "Live Postgres Outbox Proof",
	}))
	if err != nil {
		t.Fatalf("CreateItem (postgres): %v", err)
	}

	var count int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM _ntr.outbox WHERE resource_urn = $1`, ResourceURN(resp.Msg.Item.Id)).Scan(&count); err != nil {
		t.Fatalf("query _ntr.outbox: %v", err)
	}
	if count != 1 {
		t.Fatalf("expected 1 _ntr.outbox row for %s, got %d", resp.Msg.Item.Id, count)
	}

	listResp, err := svc.ListItems(ctx, connect.NewRequest(&itemsv1.ListItemsRequest{PageSize: 10}))
	if err != nil {
		t.Fatalf("ListItems (postgres): %v", err)
	}
	if len(listResp.Msg.GetItems()) == 0 {
		t.Fatalf("expected persisted items from postgres")
	}
}
