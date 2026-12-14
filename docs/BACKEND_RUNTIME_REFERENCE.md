# NTR-OS Backend Runtime, Database, Outbox & Wire Contract Reference

This reference documents every runtime contract your Go Connect-RPC backend interacts with inside both Kubernetes (`ntr-operator`) and local development (`ntr dev`): PostgreSQL `_ntr` tables, injected environment variables, binary Connect-RPC headers, Go helpers, inbound webhooks/events, and live BSR contract discovery.

---

## 1. Exact `_ntr.outbox` & `_ntr.inbox_dedupe` SQL Schema

When `infrastructure.postgres.enabled: true` and `infrastructure.postgres.outbox: true` are set in `system.ntr.yaml`, NTR-OS automatically creates the `_ntr` schema in your System's isolated database (`sys_<hash>`) before running your `migrations/*.sql`.

### Exact Provisioned DDL (`pkg/sqlschema/ntr_system_schema.sql`)

```sql
CREATE SCHEMA IF NOT EXISTS _ntr;

CREATE TABLE IF NOT EXISTS _ntr.outbox (
    id             UUID        PRIMARY KEY,                  -- UUIDv7 (time-ordered, used as Nats-Msg-Id)
    event_type     TEXT        NOT NULL,                     -- Full Protobuf message name
    resource_urn   TEXT        NOT NULL,                     -- ntr://<system-id>/<class>/<uuidv7>
    entity_version BIGINT      NOT NULL DEFAULT 1,           -- Monotonic entity version
    actor_sub      TEXT        NOT NULL DEFAULT '',          -- Originating Principal or SA subject
    obo_act_sub    TEXT        NOT NULL DEFAULT '',          -- Optional RFC 8693 On-Behalf-Of actor
    payload        BYTEA       NOT NULL,                     -- Serialized binary Protobuf bytes (no JSON)
    trace_parent   TEXT        NOT NULL DEFAULT '',          -- W3C OpenTelemetry traceparent
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at   TIMESTAMPTZ                               -- NULL until relayed to NATS JetStream
);

CREATE INDEX IF NOT EXISTS idx_ntr_outbox_unpublished
    ON _ntr.outbox (id ASC)
    WHERE published_at IS NULL;

CREATE OR REPLACE FUNCTION _ntr.notify_outbox_insert() RETURNS TRIGGER AS $$
BEGIN
    PERFORM pg_notify('ntr_outbox', NEW.id::TEXT);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ntr_outbox_notify ON _ntr.outbox;
CREATE TRIGGER trg_ntr_outbox_notify
    AFTER INSERT ON _ntr.outbox
    FOR EACH ROW
    EXECUTE FUNCTION _ntr.notify_outbox_insert();

CREATE TABLE IF NOT EXISTS _ntr.inbox_dedupe (
    event_id     UUID        PRIMARY KEY,
    handler_rpc  TEXT        NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ntr_inbox_dedupe_processed_at
    ON _ntr.inbox_dedupe (processed_at);
```

### Column Rules & Common Pitfalls

| Table.Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_ntr.outbox.id` | `UUID` | `PRIMARY KEY` | **Must be a UUIDv7** (`uuid.NewV7()`). Used as NATS `Nats-Msg-Id` for exactly-once JetStream deduplication. |
| `_ntr.outbox.event_type` | `TEXT` | `NOT NULL` | Full Protobuf message name (e.g., `string(msg.ProtoReflect().Descriptor().FullName())`, such as `acme.ntr.starter.items.v1.ItemCreatedEvent` or `ntr.core.search.v1.SearchDocumentUpsertedEvent`). |
| `_ntr.outbox.resource_urn` | `TEXT` | **`NOT NULL`** | **Always required!** Must be the affected entity's URN (`ntr://<system-id>/<class>/<uuidv7>`). Omitting `resource_urn` causes a Postgres `NOT NULL` violation. |
| `_ntr.outbox.entity_version` | `BIGINT` | `NOT NULL DEFAULT 1` | Monotonic entity version (incremented on every mutation). |
| `_ntr.outbox.actor_sub` | `TEXT` | `NOT NULL DEFAULT ''` | Caller's `X-Ntr-Sub` header value. |
| `_ntr.outbox.obo_act_sub` | `TEXT` | `NOT NULL DEFAULT ''` | Optional `X-Ntr-Act` (On-Behalf-Of) header value. |
| `_ntr.outbox.payload` | `BYTEA` | **`NOT NULL`** | **Strictly binary Protobuf bytes (`proto.Marshal(msg)`). NEVER insert JSON!** `ntr-outbox-relay` wraps these exact bytes inside `ntr.core.events.v1.EventEnvelope.payload` and publishes to NATS JetStream (`NTR_EVENTS`). |
| `_ntr.outbox.trace_parent` | `TEXT` | `NOT NULL DEFAULT ''` | Optional `Traceparent` header value for distributed tracing. |
| `_ntr.outbox.published_at` | `TIMESTAMPTZ` | Nullable | Leave `NULL` on insert. `ntr-outbox-relay` claims unpublished rows (`FOR UPDATE SKIP LOCKED`, batch size 100), publishes to JetStream, and sets `published_at = now()`. |
| `_ntr.inbox_dedupe` | `(event_id, handler_rpc, processed_at)` | `event_id` PK | Insert `ON CONFLICT (event_id) DO NOTHING` inside the same DB transaction as your event handler; skip processing when `RowsAffected() == 0`. |

### Atomic Outbox Insert Pattern (Go + `pgx/v5`)

```go
payload, err := proto.Marshal(eventMsg)
if err != nil {
    return err
}
eventID, err := uuid.NewV7()
if err != nil {
    return err
}
_, err = tx.Exec(ctx, `
    INSERT INTO _ntr.outbox
        (id, event_type, resource_urn, entity_version, actor_sub, obo_act_sub, payload, trace_parent)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
`,
    eventID,
    string(eventMsg.ProtoReflect().Descriptor().FullName()),
    resourceURN,
    int64(entityVersion),
    req.Header().Get("X-Ntr-Sub"),
    req.Header().Get("X-Ntr-Act"),
    payload,
    req.Header().Get("Traceparent"),
)
```

> **Preview Isolation (`ADR-41`):** For `PRIVATE` canary preview installations (`ntr preview`), `ntr-outbox-relay` automatically routes events to `ntr.events.preview.<hash>.*` so preview traffic never triggers production GA subscribers.

---

## 2. Injected Runtime Environment Variables

### Production Pod (`ntr-operator`, `internal/operator/resources.go`) & Local Dev (`ntr dev`, `.ntr-dev/system.env`)

| Environment Variable | Kubernetes Production (`app` container) | Local Dev (`.ntr-dev/system.env`) | Purpose |
| --- | --- | --- | --- |
| `NTR_SYSTEM_ID` | `<system.id>` | `<system.id>` | Canonical System ID (used as `X-Ntr-Caller-System` by `pkg/ntrclient`). |
| `NTR_INSTALLATION_ID` | `<NtrSystem CR name>` | *(optional)* | Installation UUIDv7 / name (required for `RealtimeService`, `IngressService`, multi-install routing). |
| `NTR_BIND_ADDR` | `127.0.0.1:<port>` (default `9090`) | `127.0.0.1:9090` | **Mandatory loopback bind address.** Your server MUST refuse non-loopback binds. |
| `NTR_PDP_ADDR` | `127.0.0.1:8444` | *(use `NTR_PDP_LOCAL_URL`)* | Co-located `ntr-pdp` Phase 2 local listener (`PdpService`). |
| `NTR_PDP_LOCAL_URL` | *(use `NTR_PDP_ADDR`)* | `http://127.0.0.1:8444` | Full HTTP URL to local `ntr-pdp` Phase 2 listener (`pkg/ntrclient` checks `NTR_PDP_URL` → `NTR_GATEWAY_URL` → `NTR_PDP_LOCAL_URL` → `NTR_PDP_ADDR`). |
| `NTR_GATEWAY_URL` | `http://ntr-gateway.<ns>.svc.cluster.local:8080` | `http://127.0.0.1:8080` | In-cluster Edge Gateway base URL for calling Core IAM and peer System RPCs. |
| `NTR_CORE_SERVICES_URL` | `http://ntr-core-services.<ns>.svc.cluster.local:8085` | `http://127.0.0.1:8080` (via Gateway) | Core Standard Services endpoint (Storage, AI, Connectors, Email, Activity, Mailbox, Settings, Notifications, Scheduler, Sharing, Search). |
| `NTR_REALTIME_URL` | `http://ntr-realtime.<ns>.svc.cluster.local:8086` | `http://127.0.0.1:8080` (via Gateway) | Core Realtime endpoint (`Publish`, `Broadcast`, `Presence`, `MintChannelToken`, `RevokeChannelMember`). |
| `NTR_INTERNAL_SERVICE_TOKEN` | From `ntr-kms-master` Secret (`master-key`) | *(optional)* | Internal cluster service authentication token when calling Core internal service endpoints. |
| `NTR_ENV` | `"production"` / `"staging"` | `"development"` | Controls dev-only features (`SeedService` is blocked outside `"development"`). |
| `DATABASE_URL` | From Postgres Secret (via PgBouncer if configured) | `postgres://ntr:ntr@127.0.0.1:5432/sys_<hash>?sslmode=disable` | Scoped PostgreSQL connection string for your isolated `sys_<hash>` database (injected when `postgres.enabled: true`). |
| `VALKEY_ADDR` | `<valkey-host>:6379` (or dedicated Valkey) | *(see `NTR_VALKEY_ADDR`)* | Valkey / Redis address in Kubernetes pods (and mirrored peers). |
| `NTR_VALKEY_ADDR` | — | `127.0.0.1:6379` | Valkey address written to `.ntr-dev/system.env` (check `VALKEY_ADDR` with fallback to `NTR_VALKEY_ADDR`). |
| `NTR_NATS_URL` | `nats://...` | `nats://127.0.0.1:4222` | NATS JetStream cluster URL (used primarily by Core sidecars). |
| `NTR_DEV_UI_BASE` | — | `/assets/systems/<12-hex-hash>/` | Vite dev server `base` path resolved automatically by `ui/vite.config.ts`. |

> **Database Secret Note:** In Kubernetes, `ntr-operator` also populates `DIRECT_DATABASE_URL` (bypassing PgBouncer) inside the System's Postgres Secret for DDL migrations and KMS-encrypted backup/restore jobs; runtime pods receive `DATABASE_URL`.

### Container Hardening & Required `/ntr/*` Image Layer
`ntr-operator` enforces:
- `runAsNonRoot: true`, `runAsUser: 10001`, `runAsGroup: 10001`, `fsGroup: 10001`
- `readOnlyRootFilesystem: true` (an `emptyDir` is mounted at `/tmp` for temporary scratch files)
- `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, `seccompProfile: RuntimeDefault`
- `automountServiceAccountToken: false`

Your `Dockerfile` final distroless stage **must** include the `/ntr/*` metadata layer extracted by `ntr push` and `ntr-operator`:
```dockerfile
COPY system.ntr.yaml /ntr/system.yaml
COPY policies/roles.yaml /ntr/roles.yaml
COPY ui/assets/icon.svg /ntr/icon.svg
COPY descriptors.pb /ntr/descriptors.pb
COPY migrations/ /ntr/migrations/
COPY policies/ /ntr/policies/
COPY proto/ /ntr/proto/
```

---

## 3. Binary Connect-RPC Wire Contract & Headers

NTR-OS enforces **strict binary Protobuf Connect-RPC** across all browser → Gateway → PDP → System and System → Core / peer System hops. Plain JSON REST endpoints are not supported.

### Wire Requirements
- **HTTP Method:** `POST` to `/<proto.package.ServiceName>/<MethodName>`
- **`Content-Type: application/proto`** (required — Connect binary protobuf framing; `connect.WithProtoBinary()` or `pkg/ntrclient.WithProtoBinary()`)
- **`Connect-Protocol-Version: 1`** (sent automatically by `connectrpc.com/connect` clients)

### Inbound Trusted Headers (Injected by `ntr-pdp`)
Before forwarding a request to `127.0.0.1:9090`, `ntr-pdp` **strips every client-supplied `X-Ntr-*` header** (anti-spoofing), preserves only a sanitized BCP-47 `X-Ntr-Locale`, and injects verified headers from the Ed25519 Internal JWT:

| Header | Meaning |
| --- | --- |
| `X-Ntr-Sub` | Verified canonical principal subject (e.g. `principal:<uuidv7>`). |
| `X-Ntr-Ptype` | Principal type: `INTERNAL`, `EXTERNAL`, `SERVICE_ACCOUNT`, or `PUBLIC_SHARE`. |
| `X-Ntr-Act` | Optional RFC 8693 On-Behalf-Of human actor subject. |
| `X-Ntr-Sid` | Session or API key source ID. |
| `X-Ntr-Auth-Method` | Authentication method (`session`, `api_key`, etc.). |
| `X-Ntr-Internal-Jwt` | Verified Ed25519 Internal JWT (pass to Phase 2 `PdpService` and forward to peer Systems). |
| `X-Ntr-Permissions` | Comma-separated effective permissions resolved for this System. |
| `X-Ntr-Locale` | Sanitized BCP-47 locale tag (e.g., `en`, `fr-CA`) resolved via `X-Ntr-Locale` → user preference → workspace default → `Accept-Language` → `en`. |
| `Traceparent` | W3C OpenTelemetry trace context. |
| `X-Ntr-Share-Id` | *(PUBLIC_SHARE only)* Active public share UUIDv7. |
| `X-Ntr-Share-Resource-Urn` | *(PUBLIC_SHARE only)* Root resource URN authorized by this share link. |
| `X-Ntr-Share-Include-Subresources` | *(PUBLIC_SHARE only)* `"true"` or `"false"`. |
| `X-Ntr-Share-Allow-Write` | *(PUBLIC_SHARE only)* `"true"` or `"false"`. |

### Outbound Core & Peer System Headers (`pkg/ntrclient`)
When calling Core Services or another System (such as `ntr.os/apps/business-core`), use the bundled zero-dependency `pkg/ntrclient` package:

```go
// 1. Attach IdentityInterceptor once on your Connect-RPC server handler:
path, handler := itemsv1connect.NewItemServiceHandler(
    svc,
    connect.WithInterceptors(ntrclient.IdentityInterceptor()),
)

// 2. Inside any RPC handler, call Business Core (or any peer System):
peer := ntrclient.NewPeerClient(ctx, "ntr.os/apps/business-core")
parties := ntrclient.ConnectClient(peer, businessv1connect.NewPartyServiceClient)

resp, err := parties.BatchGetParties(
    ctx,
    ntrclient.ForwardIdentity(ctx, connect.NewRequest(&businessv1.BatchGetPartiesRequest{
        Ids: partyIDs,
    })),
)
```

`pkg/ntrclient` automatically:
1. Resolves the target base URL (`NTR_PDP_URL` → `NTR_GATEWAY_URL` → `NTR_PDP_LOCAL_URL` → `NTR_PDP_ADDR` → `http://127.0.0.1:8444`), automatically prepending `http://` if a bare `host:port` is supplied.
2. Enforces binary Protobuf (`Content-Type: application/proto`).
3. Propagates caller identity & locale headers (`Authorization`, `Cookie`, `X-Ntr-Internal-Jwt`, `X-Ntr-Sub`, `X-Ntr-Actor-Sub`, `X-Ntr-Caller-System`, `X-Ntr-Locale`) and sets `X-Ntr-Target-System` so `ntr-gateway` / `ntr-pdp` enforces end-to-end RBAC on behalf of the original caller.

### Reading `X-Ntr-Locale` in Go Handlers
- In standalone Systems using `pkg/ntrclient`, read `req.Header().Get("X-Ntr-Locale")` (fallback `"en"`).
- In Core / Go SDK (`pkg/ntrcore` / `sdk/go/ntr`), `ntr.IdentityInterceptor()` populates `ntrcore.LocaleFromContext(ctx)` (and `ntr.LocaleFromContext(ctx)`), canonicalized via `ntrcore.NormalizeLocale` (default `"en"`). Use it to localize validation errors, generated PDFs, notifications, and outbound emails.

### Calling Phase 2 `PdpService` Directly (`127.0.0.1:8444`)
```go
pdpURL := os.Getenv("NTR_PDP_LOCAL_URL")
if pdpURL == "" {
    if addr := os.Getenv("NTR_PDP_ADDR"); addr != "" {
        if strings.HasPrefix(addr, "http") {
            pdpURL = addr
        } else {
            pdpURL = "http://" + addr
        }
    } else {
        pdpURL = "http://127.0.0.1:8444"
    }
}
// Call /ntr.core.pdp.v1.PdpService/AuthorizeResource with:
//   InternalJwt: req.Header().Get("X-Ntr-Internal-Jwt")
//   Permission:  "starter.items.write"
//   Target: &pdpv1.ResourceCheckTarget{
//       ResourceUrn:   item.URN,
//       ResourceClass: "item",
//       Attributes:    attrsStruct,
//   }
```

---

## 4. Inbound Webhook & Event Delivery Contracts

### A. Static Manifest Webhooks (`webhooks.inbound` in `system.ntr.yaml`)
When an external provider sends an HTTP request to your declared `webhooks.inbound[].path` on Edge Gateway:
1. `ntr-gateway` reads up to **5 MB** of the raw request body without parsing or re-encoding it (`signature_mode: raw_body`).
2. `ntr-gateway` constructs `ntr.core.http.v1.InboundWebhookRequest`:
   - `webhook_path`, `method`, `headers` (`map<string, HeaderValues>`), `query_params`, `raw_body` (`bytes`), `remote_ip`, `received_at`.
3. `ntr-gateway` POSTs binary `Content-Type: application/proto` to your `handler_rpc` through `ntr-pdp` with a workload JWT.
4. Your handler verifies the provider's HMAC signature over `req.Msg.RawBody`, processes idempotently, and returns `ntr.core.http.v1.InboundWebhookResponse` (`status_code`, `headers`, `body`), which Gateway relays back to the webhook sender.

### B. Dynamic Runtime Webhook Endpoints (`ntr.core.ingress.v1.IngressService`)
For user-created or per-connection webhooks (e.g. Stripe, QuickBooks, GitHub) managed under **Administration → Events & Ingress**:
- Call `IngressService/CreateEndpoint` (`ProviderPreset`, `SignatureHeader`, `SigningSecret`, `TargetHandlerRpc`).
- Core verifies signatures at the edge, records delivery logs with 1-click replay, and invokes your `TargetHandlerRpc` with `ntr.core.ingress.v1.IngressEventReceived` containing a unique UUIDv7 `delivery_id` — deduplicate atomically in `_ntr.inbox_dedupe`.

### C. Subscribed NATS Events (`events.subscribes` in `system.ntr.yaml`)
For every entry in `events.subscribes`:
1. `ntr-outbox-relay` creates a durable NATS JetStream consumer (`sub_<subscriber-hash>_<event-hash>`) on `NTR_EVENTS`.
2. Each `ntr.core.events.v1.EventEnvelope` is wrapped in **Protobuf field 1** (`EventEnvelope envelope = 1;`) of your handler RPC's request message and POSTed with `Content-Type: application/proto` and `Authorization: Bearer <workload-jwt>` to your `ntr-pdp` sidecar.
3. HTTP `2xx` acknowledges (`Ack`) the message. Any non-2xx or transport error triggers exponential backoff retries (`50ms`, `250ms`, `1s`, `5s`) up to `max_retries` (default `5`), after which the message is routed to your Dead-Letter Queue (`dead_letter: true`) and `Term`ed.
4. Always unmarshal `envelope.Payload` into the concrete Protobuf event message and wrap your DB work in `_ntr.inbox_dedupe` keyed by `envelope.EventId`.

---

## 5. Live Contract Discovery (BSR & CLI)

Never guess Core or peer System Protobuf definitions — query your live NTR-OS instance directly after `./ntr login <url> --api-key ntr_dev_...`:

```bash
# List all Protobuf files published in NTR-OS Core's BSR module
buf ls-files registry.os.ntr.dev/ntr/core

# Inspect every installed System, its RPCs, auth permissions, events, UI slots, and BSR deps
./ntr introspect --remote
./ntr introspect --remote --json

# Add discovered BSR modules to buf.yaml under `deps:`, then pull & generate Go + TS stubs:
buf dep update
make proto-gen

# Publish your own System's proto/ contracts to the instance BSR so peer Systems can import them:
make sync-protos   # runs ./ntr catalog sync-protos .
```
