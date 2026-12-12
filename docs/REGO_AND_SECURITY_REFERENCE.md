# NTR-OS OPA Rego, Authorization & Security Reference

Every NTR-OS System runs behind an unmodifiable `ntr-pdp` sidecar executing **OPA Rego v1** (`data.ntr.base.allow`) in memory with sub-millisecond latency and zero runtime calls to `ntr-iam`.

This reference documents the exact Rego `input` schema, `data.ntr_state` store, Phase 1 vs Phase 2 authorization lifecycle, `policies/roles.yaml` syntax, Headless / API-Only UI Access (Phase 49), and External Guest isolation rules (Phases 27 & 51).

---

## 1. Exact OPA Rego `input` Schema

`ntr-pdp` builds the `input` JSON document in `internal/pdp/engine.go` and evaluates `data.ntr.base.allow`.

> **CRITICAL FIELD NAME:** Caller identity claims live under **`input.jwt.*`** — **NOT** `input.principal.*`.

### Phase 1 (`perimeter`) `input` Document

```json
{
  "phase": "perimeter",
  "jwt": {
    "iss": "ntr-iam",
    "sub": "principal:0195a000-0000-7000-8000-000000000001",
    "ptype": "INTERNAL",
    "jti": "0195a000-0000-7000-8000-000000000099",
    "sid": "session:0195a000-...",
    "auth_m": "session",
    "act": {
      "sub": "principal:0195a000-..."
    },
    "key_scope": {
      "roles": ["starter.viewer"],
      "urns": ["ntr://acme.internal/ntr/starter/item/0195..."]
    }
  },
  "rpc": {
    "service": "acme.ntr.starter.items.v1.ItemService",
    "method": "UpdateItem",
    "required_permission": "starter.items.write",
    "allow_anonymous": false,
    "allow_external": false,
    "allow_public_share": false,
    "feature_gate": ""
  },
  "resource": {}
}
```

### Phase 2 (`resource`) `input` Document

Triggered when your Go handler calls `PdpService/AuthorizeResource` or `BatchAuthorizeResources` on `127.0.0.1:8444`:

```json
{
  "phase": "resource",
  "jwt": {
    "iss": "ntr-iam",
    "sub": "principal:0195a000-0000-7000-8000-000000000001",
    "ptype": "INTERNAL",
    "jti": "...",
    "sid": "...",
    "auth_m": "session"
  },
  "rpc": {
    "required_permission": "starter.items.write",
    "allow_external": true
  },
  "resource": {
    "urn": "ntr://acme.internal/ntr/starter/item/0195a000-0000-7000-8000-000000000002",
    "class": "item",
    "ancestors": [
      "ntr://acme.internal/ntr/starter/folder/0195a000-0000-7000-8000-000000000001"
    ],
    "attrs": {
      "status": "ARCHIVED",
      "owner_sub": "principal:0195a000-0000-7000-8000-000000000001",
      "amount_cents": 1500000
    }
  }
}
```

### Field Reference

| Path | Type | Description |
| --- | --- | --- |
| `input.phase` | `"perimeter" \| "resource"` | Evaluation phase. Use `input.phase == "resource"` in ABAC rules that inspect `input.resource.*`. |
| `input.jwt.sub` | `string` | Canonical caller subject (e.g., `principal:<uuidv7>` or `sa:<system-id>`). |
| `input.jwt.ptype` | `string` | Principal type: `"INTERNAL"`, `"EXTERNAL"`, `"SERVICE_ACCOUNT"`, or `"PUBLIC_SHARE"`. |
| `input.jwt.iss` | `string` | Token issuer (`ntr-iam`). |
| `input.jwt.jti` / `input.jwt.sid` | `string` | Unique JWT ID and backing session / API key source ID (checked against live revocation caches). |
| `input.jwt.auth_m` | `string` | Authentication method (`session`, `api_key`, `service_account`, etc.). |
| `input.jwt.act.sub` | `string` *(optional)* | RFC 8693 On-Behalf-Of actor subject when a Service Account acts on behalf of a human user. |
| `input.jwt.key_scope.roles` | `string[]` *(optional)* | Role dilution allowlist for scoped API keys. |
| `input.jwt.key_scope.urns` | `string[]` *(optional)* | Resource URN dilution allowlist for scoped API keys. |
| `input.rpc.service` | `string` | Full Protobuf service name (Phase 1). |
| `input.rpc.method` | `string` | RPC method name (Phase 1). |
| `input.rpc.required_permission` | `string` | Value from `(.ntr.options.v1.auth).required_permission` (Phase 1) or the `permission` argument to `AuthorizeResource` (Phase 2). |
| `input.rpc.allow_anonymous` | `bool` | Value from `(.ntr.options.v1.auth).allow_anonymous`. |
| `input.rpc.allow_external` | `bool` | Value from `(.ntr.options.v1.auth).allow_external`. |
| `input.rpc.allow_public_share` | `bool` | Value from `(.ntr.options.v1.auth).allow_public_share`. |
| `input.rpc.feature_gate` | `string` | Value from `(.ntr.options.v1.auth).feature_gate`. |
| `input.resource.urn` | `string` | Target entity URN (`ntr://<system-id>/<class>/<uuidv7>`). |
| `input.resource.class` | `string` | Resource class segment (e.g. `"item"`, `"deal"`). |
| `input.resource.ancestors` | `string[]` | Optional ancestor URNs for hierarchical RBAC scope matching. |
| `input.resource.attrs` | `object` | Arbitrary JSON attributes passed via `Target.Attributes` (`structpb.Struct`) for custom ABAC rules. |

---

## 2. Core Store (`data.ntr_state`) & `base.rego` Guardrails

`ntr-pdp` continuously syncs `data.ntr_state` from NATS JetStream (`NTR_CONTROL`). Your System Rego can read verified Directory attributes via the built-in helper `data.ntr.base.principal_attr(key)`:

| Store Path / Helper | Description |
| --- | --- |
| `data.ntr_state.env` | Runtime environment (`"production"`, `"staging"`, `"development"`). |
| `data.ntr_state.system_id` | This System's canonical ID. |
| `data.ntr_state.installation_id` | Current installation UUIDv7. |
| `data.ntr_state.visibility` | `"GA"`, `"BETA"`, or `"PRIVATE"` (canary preview). |
| `data.ntr_state.quarantined` | `true` when Force-Unloaded / quarantined (fails closed `<1ms`). |
| `data.ntr_state.feature_gates` | `map<string, bool>` of resolved Core & System feature gates. |
| `data.ntr_state.roles` | `map<string, string[]>` of role name → permission list. |
| `data.ntr_state.bindings` | `map<sub, [{role, scope_urn}]>` of direct IAM role bindings. |
| `data.ntr_state.access_policy` | System Access & Licenses state (`audience_mode`, `default_role`, `group_grants`, `principal_grants`, `excluded_principals`). |
| `data.ntr_state.principal_groups` | `map<sub, group_id[]>` of IAM group memberships. |
| `data.ntr.base.principal_attr(key)` | Helper (`ADR-46`) returning verified Directory attribute `data.ntr_state.principal_attrs[input.jwt.sub][key]` (e.g. `data.ntr.base.principal_attr("hr.department") == "finance"`). |

### Non-Overridable Core Guardrails
Core `base.rego` enforces these hard rules **before** allowing any request — System Rego can **never** weaken them:
1. **Quarantine:** All RPCs fail closed when `data.ntr_state.quarantined == true`.
2. **Seed Blocking:** `ntr.dev.v1.SeedService` is unconditionally blocked outside `data.ntr_state.env == "development"`.
3. **Feature Gates (`feature_gate`):** Denied if `input.rpc.feature_gate != ""` and `data.ntr_state.feature_gates[gate]` is not `true`.
4. **External Guest Perimeter:** `input.jwt.ptype == "EXTERNAL"` is denied unless `input.rpc.allow_external == true`.
5. **Private Preview Sandbox (`ADR-41`):** `PRIVATE` preview installations are hidden from principals outside `allowed_principals` / `allowed_roles`, and cannot invoke mutating RPCs on GA Systems unless explicitly allowlisted.
6. **License Exclusions:** Principals in `access_policy.excluded_principals` are unconditionally denied (deny-overrides).
7. **API Key Dilution:** Scoped API keys (`key_scope.roles`, `key_scope.urns`) strictly intersect with the caller's underlying grants.
8. **Hardened Public Sharing (`PUBLIC_SHARE`):** Evaluated **in Go inside `EvaluatePerimeter` before Rego even executes** (cannot be bypassed by System Rego):
   - Requires valid non-revoked `ShareScope` where `ShareScope.SystemID == system_id`.
   - Requires `allow_public_share: true` on the Protobuf RPC option.
   - Blocks `mutating: true` RPCs unless `ShareScope.AllowWrite == true`.
   - Enforces `feature_gate` if declared on the RPC.
   - Injects trusted headers `X-Ntr-Share-Id`, `X-Ntr-Share-Resource-Urn`, `X-Ntr-Share-Include-Subresources`, and `X-Ntr-Share-Allow-Write` into your handler so you **must** verify the requested record matches `X-Ntr-Share-Resource-Urn` (or is a descendant when `IncludeSubresources == "true"`).

---

## 3. Authoring Custom System Rego (`policies/authz.rego`)

System Rego files live under `policies/` (declared by `security.rego_dir`) in **`package system.authz`**. Core `base.rego` allows a request only when `count(data.system.authz.deny) == 0`.

```rego
package system.authz

# Deny editing archived records in Phase 2 (resource check)
deny contains "archived items cannot be modified" if {
	input.phase == "resource"
	input.rpc.required_permission == "starter.items.write"
	input.resource.attrs.status == "ARCHIVED"
}

# Example ABAC using verified Directory attributes (ADR-46)
deny contains "only finance department may approve high-value items" if {
	input.phase == "resource"
	input.rpc.required_permission == "starter.items.approve"
	input.resource.attrs.amount_cents > 1000000
	data.ntr.base.principal_attr("hr.department") != "finance"
}
```

Unit test your rules in `policies/authz_test.rego` and run `opa test -v policies/` (also run automatically by `./ntr lint .`).

---

## 4. Protobuf Auth Options (`(.ntr.options.v1.auth)`)

Every RPC in your `.proto` files **must** declare `(.ntr.options.v1.auth)` so `ntr-pdp` can build its `MethodRegistry` from `descriptors.pb`. Unknown RPC paths are denied by default (`permission_denied`).

> **Leading Dot Tip:** If your proto package contains `.ntr.` (e.g., `acme.ntr.starter.items.v1`), always prefix Core options with a leading dot: `(.ntr.options.v1.auth)`, `(.ntr.options.v1.resource)`, `(.ntr.mcp.v1.tool)`, `(.ntr.settings.v1.setting)`.

```protobuf
rpc GetItem(GetItemRequest) returns (GetItemResponse) {
  option (.ntr.options.v1.auth) = {
    required_permission: "starter.items.read"
    allow_external: true          // Optional: permit invited EXTERNAL guests
    allow_public_share: true      // Optional: permit read-only PUBLIC_SHARE links
    feature_gate: ""              // Optional: Core/System feature gate key
    mutating: false               // Set true on writes for automatic PDP Audit Log emission
  };
}
```

| Option Field | Type | Default | Behavior |
| --- | --- | --- | --- |
| `required_permission` | `string` | `""` | Permission string defined in `policies/roles.yaml`. |
| `allow_anonymous` | `bool` | `false` | Permits unauthenticated requests (still gated by quarantine, feature gates, and Edge rate limits). |
| `allow_external` | `bool` | `false` | Permits `EXTERNAL` guest principals (when they also hold a grant to this System). |
| `allow_public_share` | `bool` | `false` | Permits scoped `PUBLIC_SHARE` capability JWTs (`Phase 33`). |
| `mutating` | `bool` | `false` | Emits an immutable PDP Audit Log record on `ALLOW` (all `DENY` decisions are always audited) and enforces `PUBLIC_SHARE` / `PRIVATE` preview write guardrails. |
| `feature_gate` | `string` | `""` | Requires the named Feature Gate to be enabled (`<100ms` PDP sync). |

---

## 5. Phase 1 Perimeter vs Phase 2 Resource Authorization Lifecycle

1. **Phase 1 — Perimeter (`ntr-pdp` on `:8443`, automatic):**
   - `ntr-gateway` exchanges the browser session cookie or API key (`ntr_key_...`) for a short-lived Ed25519 Internal JWT and forwards the binary Connect-RPC call to your pod's `ntr-pdp` sidecar (`:8443`).
   - `ntr-pdp` looks up the RPC in `descriptors.pb`, strips all client-supplied `X-Ntr-*` headers (preserving sanitized `X-Ntr-Locale`), verifies the Ed25519 signature + revocation lists, evaluates `EvaluatePerimeter` (`input.phase == "perimeter"`), injects verified `X-Ntr-*` headers (including `X-Ntr-Internal-Jwt` and `X-Ntr-Permissions`), and proxies to `127.0.0.1:9090`.
2. **Phase 2 — Resource / Record-Level (`127.0.0.1:8444`, called from Go handler):**
   - After loading a record from PostgreSQL, call `ntr.core.pdp.v1.PdpService/AuthorizeResource` (or `BatchAuthorizeResources` / `ListAuthorizedScopes`) against `NTR_PDP_ADDR` (`http://127.0.0.1:8444`), passing the `X-Ntr-Internal-Jwt` header value, required permission, and `ResourceCheckTarget{ResourceUrn, ResourceClass, Ancestors, Attributes}`.
   - For list RPCs, use `ListAuthorizedScopes` (`ALLOW_ALL`, `SCOPED_URNS`, `DENY_ALL`) + UUIDv7 keyset cursor pagination (`WHERE id > $cursor ORDER BY id ASC LIMIT $limit`) and `BatchAuthorizeResources` when `RequiresBatchAbacCheck` is true (never SQL `OFFSET`).

---

## 6. `policies/roles.yaml` Syntax

NTR-OS IAM (`internal/iam/access.go` → `ParseRolesYAML`) ingests `policies/roles.yaml` (bundled at `/ntr/roles.yaml`) and supports **both** canonical list syntax and map syntax:

### Map Syntax (used in `system-starter`)
```yaml
roles:
  starter.viewer:
    display_name: Viewer
    description: Read-only access to Starter System items.
    default: true
    permissions:
      - starter.items.read
  starter.admin:
    display_name: Admin
    description: Full read/write access to Starter System items.
    permissions:
      - starter.items.read
      - starter.items.write
```

### List Syntax
```yaml
roles:
  - name: starter.viewer
    display_name: Viewer
    description: Read-only access to Starter System items.
    default: true
    permissions:
      - starter.items.read
  - name: starter.admin
    display_name: Admin
    description: Full read/write access to Starter System items.
    permissions:
      - starter.items.read
      - starter.items.write
```

| Field | Required | Description |
| --- | --- | --- |
| `name` (or map key) | **Yes** | Globally scoped role identifier (convention: `<system-slug>.<role>`, e.g. `starter.editor`). |
| `display_name` | No | Friendly label shown in IAM drawers (auto-humanized from the last `.` segment if omitted). |
| `description` | No | Short explanation of what the role grants. |
| `default` | No | Marks the suggested default role for new grants. |
| `permissions` | **Yes** | Deduplicated list of permission strings referenced by `(.ntr.options.v1.auth).required_permission`. |

---

## 7. Headless / API-Only System Access (Phase 49)

Foundational Systems (like **Business Core**) often need to remain callable over Connect-RPC by other Systems (CRM, Notes, Billing) acting on behalf of a user, while hiding their standalone Dock icon and `/<mount_path>/*` UI pages from non-technical users.

### Declaring a Manifest UI Gate
Add `ui.ui_required_permission` to `system.ntr.yaml`:
```yaml
ui:
  bundle: /ui/dist
  mount_path: /business
  ui_required_permission: business.ui.access
```

### IAM 3-State Access Mode & Resolution Chain
In **Administration → IAM → System Access** (and per-user/per-group drawers), Admins configure:
- **System Policy `default_ui_access`:** `"allow"` (show standalone UI by default) or `"explicit_only"` (Headless / API-only by default unless explicitly granted UI access).
- **Per-User / Per-Group Access Mode:** **`Full (UI + API)`** (`ui_access_mode: "allow"`), **`API only (Headless)`** (`ui_access_mode: "deny"`), or **`Inherit`** (`ui_access_mode: "inherit"`), alongside **`No access`** (no grant / excluded).

`ResolveUiAccess(principal, systemID, ui_required_permission)` evaluates strictly in this order:
1. If the principal has **no** system access (or is excluded/inactive) → **denied** (neither UI nor API).
2. Explicit principal grant `ui_access_mode`: `"deny"` → API-only (`false`); `"allow"` → Full UI (`true`).
3. Group grants `ui_access_mode`: `"allow"` beats `"deny"` across the principal's groups.
4. System policy `default_ui_access`: `"explicit_only"` → API-only (`false`) for non-admins (`instance.admin` retains UI access).
5. Manifest `ui.ui_required_permission` (if set): caller must hold that permission via effective roles (or `instance.admin`).

### Runtime Behavior When a User Has `API only (Headless)` Access
- **Hidden:** Omitted from the far-left Systems Dock (`ShellService/GetShellBootstrap`), standalone nav routes, and Cmd+K navigation actions targeting standalone routes. Direct browser navigation to `/<mount_path>/*` renders Core's clean **"Standalone UI not enabled for your account"** screen.
- **Preserved:** Backend Connect-RPC calls through `ntr-pdp`, Core Search hits, `<NtrResourcePicker />`, and embedded cross-system slots (`activity_card`, `entity_badge`, `entity_hover_card`) **continue to work normally** under the user's API roles.

---

## 8. External Guest Isolation Rules (Phases 27 & 51)

NTR-OS treats `EXTERNAL` principals (invited clients, vendors, contractors) as strictly sandboxed:

1. **Edge Gateway Hard Perimeter (`internal/gateway/guest_isolation.go`):**
   - Unconditionally blocks `/ntr.core.search.v1.*` (zero cross-app global search).
   - Unconditionally blocks internal/admin Core services: `/ntr.core.audit.v1.`, `/ntr.core.observability.v1.`, `/ntr.core.catalog.v1.`, `/ntr.core.ingress.v1.`, `/ntr.core.egress.v1.`, `/ntr.core.connectors.v1.`, `/ntr.core.scheduler.v1.`, `/ntr.core.email.v1.`, `/ntr.core.mailbox.v1.`, and `/ntr.core.ai.v1.`.
   - Fails closed on every mounted System prefix unless the guest holds an active grant for that exact `system_id`.
2. **PDP RPC Opt-In:** Every RPC callable by a guest must explicitly set `allow_external: true` in `(.ntr.options.v1.auth)` AND enforce resource-level grants in Phase 2 (`AuthorizeResource`).
3. **Manifest Portal Opt-In & Delegated Invites:**
   - Declare `ui.portal.allow_external_principals: true` in `system.ntr.yaml`.
   - Non-admin channel/project owners holding `core.portals.guests.invite` can invite external guests via `<NtrGuestInviteModal />` (`PortalsService/InviteExternalGuest`), bounded strictly to their own System and enforced against the workspace's `max_external_seats` entitlement quota (reusing an existing guest principal consumes zero extra seats).
   - Core emits `ntr.core.portals.guest_invited` on `NTR_EVENTS` so your backend can automatically add the invited guest to the target channel/record.
4. **Guest-Safe Principal Hydration:** `useNtrPrincipals(ids)` calls `IamService/BatchResolvePrincipals` (`allow_external: true`), which returns only `{ id, display_name, avatar_url, type, status }` (stripping internal emails) and prevents `403` errors for guests and non-admin internal users.
5. **Per-Channel Zero-Trust Realtime ACL (Phase 51):**
   - Declare `auth_mode: channel_token` and `allow_external: true` under `realtime.channels`.
   - Guests can only subscribe to channels for which your backend minted a short-lived Ed25519 JWT via `RealtimeService/MintChannelToken` (default 15m TTL, max 1h, auto-refreshed by `useNtrChannel` / `useNtrPresence`), plus their own `core:user:<self>` channel.
   - Calling `RealtimeService/RevokeChannelMember` immediately disconnects the guest from the live Centrifugo channel and rejects any previously minted token.
6. **Adaptive Guest Shell:**
   - Core Shell hides Admin, Marketplace, Updates, Capacity, Directory, and internal Global Search for `EXTERNAL` principals.
   - **Single-System Portal Mode:** If a guest has UI access to only **1 System**, Core Shell automatically hides the far-left App Dock and shows a compact top-right account/theme/language pill so your System feels like a dedicated Client Portal. If granted 2+ Systems, a slim Dock shows only those Systems.
