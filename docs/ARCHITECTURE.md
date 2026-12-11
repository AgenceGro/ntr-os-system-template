# NTR-OS System Architecture

This guide explains how **NTR-OS** works under the hood and how your **System** runs inside it.

---

## 1. What Is NTR-OS?

**NTR-OS** is an enterprise application operating system that unifies an organization's internal and external tools inside one workspace:

- **One Shell:** Users open one URL (e.g., `https://os.your-company.com`) with a single Systems Dock, Managed Main Menu sidebar, Top Bar (breadcrumbs + managed controls), Command Palette (`Cmd+K`), Notification Center, and Light/Dark theme.
- **One Identity & Security Plane:** Every internal employee, external collaborator/guest, and API key lives in NTR-OS IAM (`ntr-iam`). Every single RPC passes through `ntr-gateway` and an unmodifiable per-pod `ntr-pdp` (OPA Rego) sidecar before reaching your code.
- **One Data & Event Backbone:** Every System gets an isolated PostgreSQL logical database (`sys_<hash>`), an atomic `_ntr.outbox` table relayed to NATS JetStream, shared Valkey cache, KMS envelope encryption, and Core Standard Services (Storage, AI, OAuth Connectors, Email, Public Sharing, Realtime WebSockets, Search, Audit, Settings).
- **One Runtime (`ntr-operator`):** NTR-OS orchestrates every System inside Kubernetes as a hardened, non-root distroless pod with automatic backups, lossless rollback, and default-deny egress.

---

## 2. Hosted Inside NTR-OS — Never Externally

An NTR-OS System is **never** deployed to Vercel, Netlify, Railway, Render, Fly.io, Heroku, Supabase, Firebase, or a standalone Node.js/Next.js server.

```
Browser (NTR-OS Core Web Shell)
  │  Static ESM mount: /_ntr/ui/entry.js (React 19 + @ntr-os/sdk + @ntr-os/ui)
  │  Binary Connect-RPC (application/proto, HttpOnly session cookie)
  ▼
ntr-gateway (Edge Perimeter)
  │  Exchanges cookie/API key -> short-lived Ed25519 Internal JWT
  │  Enforces binary Protobuf & External Guest isolation
  ▼
ntr-pdp Sidecar (port 8443 — injected by ntr-operator, unmodifiable)
  │  Verifies Ed25519 JWT
  │  Evaluates your policies/authz.rego + Feature Gates + Public Share scope
  │  Writes immutable Audit Log entry
  │  Forwards to 127.0.0.1:9090 with verified X-Ntr-* identity headers
  ▼
Your System Go Server (strictly 127.0.0.1:9090 inside distroless container)
  ├── Serves embedded React static ESM bundle at /_ntr/ui/
  ├── Handles Connect-RPC handlers + Phase 2 pdp.AuthorizeResource checks
  ├── Persists domain state + atomic _ntr.outbox events in sys_<hash> PostgreSQL
  └── Calls NTR-OS Core Services & other Systems over binary Connect-RPC
```

### Why One Distroless Container?
- **Zero SSR infrastructure:** Your React UI is compiled with Vite into a pure static ESM bundle (`ui/dist/entry.js`) and embedded into the Go binary via `embed.go`.
- **Zero unauthenticated exposure:** Your Go server binds strictly to `127.0.0.1:9090`. Nothing outside the pod can reach it without traversing `ntr-pdp`.
- **Zero cluster-admin / privilege creep:** `ntr-operator` enforces `runAsNonRoot: true`, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, and `automountServiceAccountToken: false`. Write temporary files only to `/tmp`.

---

## 3. Recommended Stack

| Component | Recommended Choice | Why |
| --- | --- | --- |
| **Backend** | **Go 1.26+** + `connectrpc.com/connect` + `pgx/v5` | Compiles to a single static binary in a distroless image (~15 MB), sub-millisecond RPC overhead, native Protobuf & gRPC/Connect support. |
| **API Contracts** | **Protobuf v3** (`buf` + `proto/`) | Strict binary Connect-RPC on the wire, automatic TypeScript + Go codegen, automatic SemVer contract diffing on `ntr push`, and automatic MCP tool discovery via `(.ntr.mcp.v1.tool)`. |
| **Authorization** | **OPA Rego v1** (`policies/authz.rego` + `policies/roles.yaml`) | Declarative, fail-closed, unit-testable (`opa test -v policies/`), evaluated automatically by `ntr-pdp` with sub-millisecond latency. |
| **Frontend** | **React 19 + TypeScript** + **Vite** (static ESM) | Shared `react`, `react-dom`, `@ntr-os/sdk`, and `@ntr-os/ui` via the Shell's import map (zero duplicated framework bytes). |
| **Visual System** | **Arc UI** (`@ntr-os/ui` + Arc library) | 45+ pre-exposed Arc components + bundled Arc agent skills in `.agents/skills/arc-*`. Arc Pro available at [https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger). |

---

## 4. Data, Identifiers & Events

### UUIDv7 & Flat Immutable URNs
- Every entity primary ID and event ID **must** be a **UUIDv7** (`urn.MustNewID()` — time-ordered, index-friendly, globally unique).
- Every addressable entity uses an immutable URN:
  ```
  ntr://<system-id>/<resource-class>/<uuidv7>
  ```
  Example: `ntr://acme.internal/ntr/starter/item/0195a000-0000-7000-8000-000000000001`.

### Isolated PostgreSQL + Migrations
- Declare `infrastructure.postgres.enabled: true` in `system.ntr.yaml`.
- NTR-OS provisions a dedicated logical database (`sys_<hash>`), creates a scoped least-privilege PostgreSQL role, injects `DATABASE_URL`, and creates `_ntr.outbox` + `_ntr.inbox_dedupe`.
- Put numbered SQL migrations in `migrations/` (`0001_init.sql`, `0002_add_field.sql`, ...).
- **Upgrade strategy:**
  - `upgrade_strategy: quiesce` (default): `ntr-operator` automatically takes a KMS-encrypted backup before upgrading and rolls back losslessly if migrations or readiness probes fail.
  - `upgrade_strategy: rolling`: zero-downtime rolling upgrades, but every migration **must** be strictly additive (no `DROP COLUMN`, `DROP TABLE`, `ALTER TYPE`, or `RENAME`).

### Transactional Outbox & Async Events
Never publish events in-memory after committing a DB transaction (dual-write bugs). Always write events atomically inside the same PostgreSQL transaction into `_ntr.outbox`; the Core-injected `ntr-outbox-relay` sidecar reliably forwards them to NATS JetStream with at-least-once delivery. Make all consumers idempotent via `_ntr.inbox_dedupe`.

---

## 5. Two-Phase Authorization & Pagination

1. **Phase 1 — Perimeter (`ntr-pdp` + `policies/authz.rego`):**
   - Runs automatically before your Go handler executes.
   - Evaluates role permissions (from `policies/roles.yaml`), Feature Gates (`feature_gate`), External Guest boundaries, and Public Share read-only scopes (`allow_public_share`).
2. **Phase 2 — Resource / Record-Level (`pdp.AuthorizeResource`):**
   - For fine-grained per-record ownership, hierarchy, or ABAC rules, load the record from PostgreSQL and call `pdp.AuthorizeResource(ctx, permission, targetURN)` before returning or mutating it.
3. **Keyset Cursor Pagination:**
   - Never use SQL `OFFSET` on large tables. Use UUIDv7 keyset cursor pagination (`WHERE id < $cursor ORDER BY id DESC LIMIT $page_size`) so performance stays `O(log N)` even at millions of rows.

---

## 6. Default-Deny Outbound Egress

Every System pod starts with **zero outbound internet access** (enforced by Kubernetes `NetworkPolicy`). To call any external API (Stripe, GitHub, QuickBooks, Plaid, etc.), declare it explicitly in `system.ntr.yaml`:

```yaml
network:
  egress:
    - host: api.stripe.com
      port: 443
      reason: Create Stripe Checkout sessions and verify subscription status
```

Instance Admins review and approve declared egress hosts at install/upgrade time. Never rely on undeclared internet access — it will be dropped at the network layer.

> **Tip:** For external OAuth2 SaaS integrations (Google, Slack, QuickBooks, HubSpot, etc.) and LLM providers (OpenAI, Anthropic, Gemini), prefer NTR-OS's built-in **Connectors SDK** and **AI & Models SDK** (`docs/SDKS_AND_CORE_SERVICES.md`) so your System doesn't even need to handle external OAuth secrets or LLM API keys!
