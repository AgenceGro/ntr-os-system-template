# NTR-OS `system.ntr.yaml` Manifest Reference

This document is the authoritative field-by-field reference for `system.ntr.yaml`, validated strictly against `ntr.manifest.v1.SystemManifest` (`proto/ntr/manifest/v1/manifest.proto`) by `ntr lint`, `ntr dev`, `ntr push`, and `ntr-operator`.

> **Strict Validation (`DiscardUnknown: false`):** Unknown keys in `system.ntr.yaml` are rejected at parse time. Every enum field supports ergonomic lowercase shorthand strings (e.g., `small` → `RESOURCE_TIER_SMALL`, `entity_panel` → `SLOT_PLACEMENT_ENTITY_PANEL`, `quiesce` → `UPGRADE_STRATEGY_QUIESCE`) as well as full Protobuf enum names.

---

## Top-Level Structure

```yaml
api_version: ntr.core/v1
system: { ... }            # Required: identity, SemVer, branding, i18n display strings
i18n: { ... }              # Optional (Phase 48): locale defaults & translation bundles
modules: [ ... ]           # Protobuf packages routed to this System
dependencies: { ... }      # Hard and soft peer System dependencies
infrastructure: { ... }    # PostgreSQL, Valkey, Object Storage buckets
network: { ... }           # Explicit outbound egress allowlist (default-deny)
webhooks: { ... }          # Static inbound webhooks
workloads: { ... }         # grpc_service, worker, and cron workloads
events: { ... }            # Published and subscribed NATS JetStream events
security: { ... }          # OPA Rego directory & roles.yaml path
ui: { ... }                # ESM bundle, mount path, nav, slots, Cmd+K actions, portal, headless UI gate
feature_gates: [ ... ]     # Declared Core feature gates
seeding: { ... }           # Deterministic dev-only mock data seeding
realtime: { ... }          # Centrifugo realtime channels, presence, Ed25519 channel ACL
extensions: { ... }        # Activity types, notification channels, directory, storage previewers/processors
access_defaults: { ... }   # Advisory install-time audience & default role hint
connectors: [ ... ]        # External OAuth2/PKCE, API-key, or custom connectors
storage_providers: [ ... ] # Virtual external drive providers (e.g., Google Drive)
ai_providers: [ ... ]      # Custom AI model providers
ai_usage: { ... }          # Consumer AI capabilities & monthly token budget
public_sharing: { ... }    # Hardened anonymous public sharing configuration
```

---

## 1. `api_version` & `system`

| Field | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `api_version` | `string` | **Yes** | — | Must be exactly `"ntr.core/v1"`. |
| `system.id` | `string` | **Yes** | — | Globally unique System ID: `<domain>/<namespace>/<system-name>` (e.g. `acme.internal/ntr/crm`). |
| `system.display_name` | `string` | **Yes** | — | Human-readable System name displayed in the Dock, Marketplace, and Admin UI. |
| `system.display_name_i18n` | `map<string, string>` | No | `{}` | Localized display names keyed by BCP-47 locale (e.g. `fr: "CRM"`, `fr-CA: "Gestion clients"`). |
| `system.version` | `string` | **Yes** | — | Strict SemVer string (`MAJOR.MINOR.PATCH`, optional pre-release/build). Keep `0.0.1` pre-release. |
| `system.min_core_version` | `string` | **Yes** | — | Minimum NTR-OS Core SemVer required (caret Major semantics: `0.1.0` targets Core `0.x.x`). |
| `system.description` | `string` | No | `""` | Short summary of what the System provides. |
| `system.description_i18n` | `map<string, string>` | No | `{}` | Localized descriptions keyed by BCP-47 locale. |
| `system.multi_install` | `bool` | No | `false` | Systems are singleton by default (`ADR-39`). Set `true` to permit multiple GA installations in one workspace. Temporary `PRIVATE` canary previews (`ntr preview`) are always permitted regardless of this flag. |

### `system.branding` & `system.branding.icon`

| Field | Type | Default | Constraints & Description |
| --- | --- | --- | --- |
| `short_name` | `string` | First 3 uppercase chars of `display_name` | 2–4 character monogram fallback. |
| `tagline` | `string` | `""` | Subtitle shown in Marketplace / Systems Manager. |
| `accent_color` | `string` | `"#1D4ED8"` | 6-digit hex color (`^#[0-9A-Fa-f]{6}$`) injected as `--ntr-sys-accent` in Light mode. |
| `accent_color_dark` | `string` | `""` | Optional 6-digit hex color (`^#[0-9A-Fa-f]{6}$`) used in Dark mode. |
| `icon.lively_icon` | `string` | `""` | Built-in Lively Kit icon identifier. |
| `icon.lively_style` | `string` | `""` | One of: `"outline"`, `"halftone"`, `"pixel"`, `"duotone"`, `"glass"`. |
| `icon.custom_svg_path` | `string` | `""` | Relative path to an XSS-safe custom SVG (`<= 32 KB`, `viewBox` required, zero `<script>` / `on*` handlers). |
| `icon.icon_bundle` | `string` | `""` | Optional Tier 2 lightweight standalone ESM icon bundle (`< 15 KB`) exporting a component accepting `NtrRailIconProps`. |
| `icon.icon_export` | `string` | `""` | Exported symbol name inside `icon_bundle`. |
| `icon.hover_animation` | `IconAnimation` | `lively_default` (if `lively_icon` set) else `none` | Shorthand hover preset (overridden by `animations.on_hover` if set). |
| `icon.animations` | `object` | `{}` | Per-state animation presets: `on_hover`, `on_active`, `on_notification_pending`, `on_notification_receive`, `on_warning`, `on_error`. |

> **Validation rule:** When `system.branding.icon` is present, at least one of `lively_icon`, `custom_svg_path`, or `icon_bundle` must be non-empty.

**`IconAnimation` enum values:** `none`, `lively_default`, `bounce`, `wiggle`, `pulse`, `spin`, `shake`, `ping`, `custom`.

---

## 2. `i18n` (Phase 48 — Localization)

Declares System-level localization defaults and the location of static `<locale>.json` translation bundles served alongside the UI ESM bundle.

```yaml
i18n:
  default_locale: en
  supported_locales: ["en", "fr", "fr-CA"]
  bundles_dir: ui/locales
```

| Field | Type | Description |
| --- | --- | --- |
| `default_locale` | `string` | Default BCP-47 locale for this System (e.g., `"en"`, `"fr-CA"`). |
| `supported_locales` | `string[]` | BCP-47 locales shipped by this System (e.g., `["en", "fr", "fr-CA"]`). |
| `bundles_dir` | `string` | Directory containing `<locale>.json` bundles (e.g., `"ui/locales"`). When packaged under `ui/dist/locales/` (or served at `/assets/systems/<hash>/locales/`), `useNtrT(systemId)` lazily loads `<locale>.json` along the fallback chain `fr-CA -> fr -> en`. |

Localized manifest maps (`system.display_name_i18n`, `system.description_i18n`, `ui.nav_items[].label_i18n`, `ui.slots[].title_i18n`, `ui.slots[].description_i18n`, `ui.actions[].label_i18n`, `ui.actions[].description_i18n`, `extensions.activity_types[].label_i18n`) are resolved server-side by `ShellService` using the active request locale (`X-Ntr-Locale` → base language → `i18n.default_locale` → `en` → base field).

---

## 3. `modules` & `dependencies`

```yaml
modules:
  - name: items
    proto_package: acme.ntr.starter.items.v1

dependencies:
  hard:
    - system: ntr.os/apps/business-core
      version: "^0.2.0"
      reason: Hydrate canonical Organization and Person Parties via PartyService/BatchGetParties.
  soft:
    - system: ntr.os/apps/notes
      version: "^0.1.0"
      reason: Optional inline embed block in Notes documents.
```

- **`modules[]`:** Each entry (`name`, `proto_package`) registers a Connect-RPC path prefix (`/<proto_package>.*`) routed by `ntr-gateway` to this System's `ntr-pdp` sidecar.
- **`dependencies.hard[]`:** Required Systems that must be installed before this System can install. `system` must be a valid System ID.
- **`dependencies.soft[]`:** Optional peer Systems; degrade gracefully when absent.

---

## 4. `infrastructure`

```yaml
infrastructure:
  postgres:
    enabled: true
    migrations_dir: /migrations
    outbox: true
    upgrade_strategy: quiesce # or rolling
  valkey:
    use_core_shared: true
    dedicated: false
  object_storage:
    buckets:
      - name: attachments
        max_object_size_mb: 50
```

| Section / Field | Type | Default | Description |
| --- | --- | --- | --- |
| `postgres.enabled` | `bool` | `false` | Provisions an isolated logical PostgreSQL database (`sys_<hash>`), scoped DB role, and `DATABASE_URL` secret. |
| `postgres.migrations_dir` | `string` | `"/migrations"` | Directory of ordered `*.sql` migrations copied to `/ntr/migrations/` in the container image. |
| `postgres.outbox` | `bool` | `false` | Auto-provisions `_ntr.outbox`, `_ntr.inbox_dedupe`, notify trigger, and injects the `ntr-outbox-relay` sidecar for `grpc_service` workloads. |
| `postgres.upgrade_strategy` | `UpgradeStrategy` | `quiesce` | `quiesce` (drain → KMS-encrypted pre-upgrade snapshot → migrate → start → auto-restore on failure) or `rolling` (zero-downtime; strictly additive DDL enforced by `ntr lint` and `ntr-operator`). |
| `valkey.use_core_shared` | `bool` | `false` | Grants access to the Core shared Valkey cluster via `VALKEY_ADDR`. |
| `valkey.dedicated` | `bool` | `false` | Provisions a dedicated per-System Valkey StatefulSet and routes `VALKEY_ADDR` to it. |
| `object_storage.buckets[]` | `BucketSpec[]` | `[]` | Declares logical Core Storage buckets (`name`, `max_object_size_mb`). Provisioned automatically in production and in `ntr dev` (`NTR_DEV_SYSTEM_DIR`). |

---

## 5. `network` & `webhooks`

### `network.egress[]`
Outbound internet egress is **DENIED by default** (enforced by Kubernetes `NetworkPolicy`). Declare every external host explicitly:

```yaml
network:
  egress:
    - host: api.stripe.com
      port: 443
      reason: Create Stripe Checkout sessions and verify subscription webhooks.
```

| Field | Required | Validation |
| --- | --- | --- |
| `host` | **Yes** | Non-empty hostname (no scheme). |
| `port` | **Yes** | Integer `1`..`65535`. |
| `reason` | **Yes** | Human-readable justification shown in the Admin install/upgrade security approval modal. |

### `webhooks.inbound[]`
Declares static public HTTP webhook routes mediated by `ntr-gateway` into binary Connect-RPC handlers behind `ntr-pdp`:

```yaml
webhooks:
  inbound:
    - path: /hooks/stripe
      handler_rpc: /acme.ntr.billing.v1.WebhookService/OnStripeWebhook
      signature_mode: raw_body
```

| Field | Required | Values / Validation |
| --- | --- | --- |
| `path` | **Yes** | Must start with `'/'`. |
| `handler_rpc` | **Yes** | Full Connect-RPC path (e.g., `/pkg.Service/Method`) accepting `ntr.core.http.v1.InboundWebhookRequest` and returning `InboundWebhookResponse`. |
| `signature_mode` | No | `raw_body` (`WEBHOOK_SIGNATURE_MODE_RAW_BODY`) preserves exact raw HTTP request bytes (up to 5 MB) so your handler can verify HMAC signatures. |

---

## 6. `workloads`

Map of workload name (e.g. `api`, `worker`, `nightly`) to `WorkloadSpec`:

```yaml
workloads:
  api:
    kind: grpc_service
    image: registry.instance/acme.internal/ntr/starter:0.1.0
    port: 9090
    resources: small
    replicas:
      min: 1
      max: 3
    health_check: grpc.health.v1.Health/Check
  nightly_rollup:
    kind: cron
    image: registry.instance/acme.internal/ntr/starter:0.1.0
    command: ["/server", "--rollup"]
    schedule: "0 2 * * *"
    resources: tiny
```

| Field | Type | Default | Validation & Description |
| --- | --- | --- | --- |
| `kind` | `WorkloadKind` | **Required** | `grpc_service`, `worker`, or `cron`. |
| `image` | `string` | **Required** | Set a matching SemVer tag or supply an immutable OCI pin. `ntr release` builds and pushes tagged images. `ntr push` verifies existing images and registers immutable pins per workload. |
| `command` | `string[]` | `[]` | Optional entrypoint command override. |
| `port` | `uint32` | `9090` | **Required** when `kind: grpc_service`. Container binds strictly to `127.0.0.1:<port>` behind `ntr-pdp` (`:8443`). |
| `resources` | `ResourceTier` | `small` | Abstract T-shirt tier: `tiny`, `small`, `medium`, `large`. |
| `replicas` | `{ min, max }` | `min: 1` | `min` cannot exceed `max` (when `max > 0`). |
| `schedule` | `string` | — | **Required** when `kind: cron`. Standard 5-field cron expression. |
| `health_check` | `string` | `"grpc.health.v1.Health/Check"` | Health check RPC for `grpc_service` workloads. |

---

## 7. `events` & `security`

```yaml
events:
  publishes:
    - acme.ntr.starter.items.v1.ItemCreatedEvent
    - ntr.core.search.v1.SearchDocumentUpsertedEvent
    - ntr.core.search.v1.SearchDocumentDeletedEvent
  subscribes:
    - event: ntr.business.v1.PartyMergedEvent
      handler_rpc: /acme.ntr.starter.items.v1.EventHandler/OnPartyMerged
      max_retries: 5
      dead_letter: true

security:
  rego_dir: /policies
  roles_file: /policies/roles.yaml
```

- **`events.publishes[]`:** Full Protobuf message names published via `_ntr.outbox`.
- **`events.subscribes[]`:** Durable NATS JetStream consumers delivering wrapped `EventEnvelope` requests to `handler_rpc` with exponential backoff (`max_retries` defaults to `5`) and optional DLQ routing (`dead_letter: true`).
- **`security.rego_dir` / `security.roles_file`:** Paths inside the System repository / image `/ntr/` layer containing OPA Rego v1 policies and role definitions. See [`docs/REGO_AND_SECURITY_REFERENCE.md`](REGO_AND_SECURITY_REFERENCE.md).

---

## 8. `ui` — Bundle, Headless Access, Nav, Slots, Actions & Portal

```yaml
ui:
  bundle: /ui/dist
  mount_path: /starter
  settings_permission: starter.admin
  ui_required_permission: starter.ui.access # Optional (Phase 49): gates standalone Dock & pages
  nav_items:
    - label: Items
      label_i18n:
        fr: Éléments
      path: /starter/items
      icon: box
      required_permission: starter.items.read
      badge_key: unread_items
  portal:
    enabled: false
    entry_export: PortalApp
    allow_external_principals: false
```

### `ui` Top-Level Fields

| Field | Type | Description |
| --- | --- | --- |
| `bundle` | `string` | Directory containing Vite static ESM build (`entry.js`, typically `/ui/dist`). |
| `mount_path` | `string` | Root URL prefix inside NTR-OS Shell (e.g. `/starter`). |
| `settings_permission` | `string` | Permission granting delegated System Admin access to this System's settings page in Admin UI. |
| `ui_required_permission` | `string` | **Phase 49 (Headless / API-Only Access):** Optional permission required to see this System's Dock icon and standalone `/<mount_path>/*` routes. Users without it still have full API, Search, `<NtrResourcePicker />`, and embedded cross-system slot access under their API roles. |
| `nav_items[]` | `NavItem[]` | Static fallback navigation entries (`label`, `label_i18n`, `path`, `icon`, `required_permission`, `badge_key`). Dynamic navigation should use `useNtrSidebar()`. |
| `portal` | `PortalSpec` | External portal opt-in: `enabled`, `entry_export`, `allow_external_principals`. Required for inviting `EXTERNAL` guests to this System (`PortalsService/InviteExternalGuest`). |

### `ui.slots[]` — All 15 `SlotPlacement` Values

| `placement` | Required / Key Fields | Where It Renders |
| --- | --- | --- |
| `entity_panel` | `export_name`, `target_urn_pattern` (`ntr://...`), `title` | Card mounted on another System's entity detail page via `<NtrEntitySlots urn={...} />`. |
| `entity_badge` | `export_name`, `target_urn_pattern` (`ntr://...`) | Compact inline pill next to an entity header via `<NtrEntityBadges urn={...} />`. |
| `overview_widget` | `export_name`, `title`, `preferred_size` (`sm` \| `md` default \| `lg`) | Deprecated and hidden. Use `ui.widgets`. |
| `topbar_pill` | `export_name`, `title` | Compact live status indicator in Core Shell top bar (admin-approved). |
| `sidebar_panel` | `export_name`, `title` | Contextual sidebar widget slot. |
| `embed_block` | `export_name`, `target_slot` (e.g. `ntr.os/apps/notes/block`), `slash_trigger`, `slash_aliases`, `keywords`, `icon`, `block_type`, `default_config_json` | Interactive inline block in rich editors (e.g. Notes `/slash` menu) via `<NtrEmbedBlockHost />`. |
| `admin_settings` | `export_name`, `title`, `description`, `target_system` (defaults to own System ID; `"ntr.os/core"` targets Instance Settings) | Custom settings UI under **Administration → Installed Systems → Your System** (receives `settingsContext`). |
| `quick_create` | `export_name`, `title`, `description`, `icon`, `aliases`, `keywords` | Global `Cmd+K` creation modal usable from any System (receives `quickCreateContext`). `aliases` are search-only natural-language phrasings (never shown in UI, e.g. `["new ticket", "nouveau billet"]`) that rank like direct title matches. |
| `entity_hover_card` | `export_name`, plus at least one of `urn_prefix` (`ntr://...`), `target_urn_pattern` (`ntr://...`), or `url_patterns` (leading `/`, `http://`, or `https://`) | Hover preview card rendered automatically by `<NtrEntityLink urn={...} href={...} />` (also used as automatic inline fallback by `<NtrUrlUnfurlCard />`). |
| `url_unfurl_card` | `export_name`, plus at least one of `url_patterns` (leading `/`, `http://`, or `https://`), `urn_prefix` (`ntr://...`), or `target_urn_pattern` (`ntr://...`) | Dedicated inline URL unfurl preview card rendered by `<NtrUrlUnfurlCard url={...} />` / `<NtrEntityPreviewCard />` (e.g. below Comms messages or in documents) and resolved via `useNtrResolveUrl(url)`. |
| `entity_inspector` (alias: `entity_peek`) | `export_name`, plus at least one of `urn_prefix` (`ntr://...`), `target_urn_pattern` (`ntr://...`), or `url_patterns`; optional **`allow_unlicensed_render: true`**, **`public_rpc`**, `url_template` | Universal right-rail inspector view rendered by `<NtrEntityInspector urn={...} />` or `useNtrInspector().openEntity(urn)` (with automatic `← Back` stack, `Open in Split View`, and `Open full page` chrome). Supports 3-tier access (`public` / `read` / `write`) for internal and external viewers. |
| `user_profile_panel` | `export_name`, `title` (optional `target_urn_pattern` starting with `ntr://`) | Contextual card mounted inside the Shell **User Profile Drawer** when clicking any avatar or `<NtrPrincipalChip />`. |
| `entity_action` | `target_urn_pattern` (`ntr://...`), `title`, `action_kind` (`navigate` default \| `quick_create` \| `rpc`), plus `url_template` (for `navigate`) or `target_rpc` starting with `/` (for `rpc`). **Zero `export_name` required!** | Declarative cross-system button rendered on another entity's page via `<NtrEntityActions urn={...} />`. Supports `payload_template_json`, `confirm_text`, `tone` (`default`\|`primary`\|`danger`), `quick_create_slot_id`. |
| `activity_card` | `slot_id`, `export_name`, `title`, optional **`allow_unlicensed_render: true`** (Phase 50) | Rich activity card inside `<NtrActivityTimeline />` receiving `NtrActivityCardProps` (`entry`, `resourceUrn`, `isRolledUp`, `canAccessSourceSystem`, `locale`). |
| `activity_action` | `slot_id`, `export_name`, `title`, `required_permission`, optional `target_urn_pattern` (Phase 50) | Quick-action button mounted in the `<NtrActivityTimeline />` header (strictly hidden unless caller holds `required_permission`). |

> **Common slot fields:** `slot_id` (must be unique within the System; defaults to `export_name` or `target_slot`), `export_name` (canonical alias for `component_export`), `required_permission`, `required_gate`, `priority` (`int32`, higher renders earlier), `title_i18n`, `description_i18n`, `icon`.
>
> **Phase 50 & NTR-108 `allow_unlicensed_render` + `public_rpc` Security Guarantee:** Setting `allow_unlicensed_render: true` on an `activity_card` slot allows `ShellService/ListSlots` and `ntr-gateway` to serve the card's static ESM bundle to authenticated internal users who lack access to your System so they can view self-contained `entry.metadata` snapshots on shared timelines — while `ntr-pdp` continues to strictly deny every backend RPC to your System (`canAccessSourceSystem: false`). On an **`entity_inspector`** (`entity_peek`) slot, `allow_unlicensed_render: true` permits both authenticated internal unlicensed viewers and invited `EXTERNAL` guests to load the inspector's static ESM bundle, and an optional exact **`public_rpc`** (e.g. `"/ntr.tickets.v1.TicketService/GetPublicTicketProjection"`) is explicitly allowed through `ntr-gateway` for authenticated callers so the inspector can hydrate a minimal non-sensitive public projection while every other RPC on the System remains strictly fail-closed (`403`).

### `ui.actions[]` — Executable `Cmd+K` Quick-Actions

```yaml
ui:
  actions:
    - id: create_item
      label: Create item
      label_i18n: { fr: Créer un élément }
      description: Create a new item directly from Cmd+K
      description_i18n: { fr: Créer un nouvel élément depuis Cmd+K }
      # Search-only natural-language aliases (never displayed in UI; ranked like direct label matches)
      aliases: ["new item", "add item", "nouvel élément", "ajouter élément"]
      keywords: ["new", "add", "item"]
      icon: plus
      target_rpc: /acme.ntr.starter.items.v1.ItemService/CreateItem
      required_permission: starter.items.write
      required_gate: starter.quick_create
      success_redirect_template: /starter/items/{{id}}
      inputs:
        - name: title
          label: Title
          kind: text # text | number | select | boolean | entity_urn | date
          required: true
          placeholder: Quarterly checklist
          field_number: 1
```

Validation rules:
- `id` (unique) and `label` are required.
- At least one of `target_rpc` (must start with `/`) or `navigate_path` is required.
- Always define search-only `aliases` with the natural verb/noun phrasings users type in `Cmd+K` (including synonyms and localized equivalents like `"new ticket"` / `"nouveau billet"` for `"Create ticket"`). `aliases` are matched diacritic-insensitively at high priority without being displayed in the UI.
- Each `inputs[]` item requires `name`, `label`, and `kind` (`text`, `number`, `select`, `boolean`, `entity_urn`, `date`); `options` is required when `kind: select`. `entity_type_filter` filters Core Search when `kind: entity_urn`. `field_number` maps to the target Protobuf field number.

---

## 9. `realtime` (ADR-40 + Phase 51 Per-Channel Zero-Trust ACL)

```yaml
realtime:
  channels:
    - pattern: "items:*"
      required_permission: starter.items.read
      presence: true
      client_publish: false
      history_size: 20
      history_ttl_seconds: 300
      auth_mode: permission     # "permission" (default) | "channel_token"
      allow_external: false
    - pattern: "rooms:*"
      auth_mode: channel_token  # Requires Ed25519 JWT from RealtimeService/MintChannelToken
      allow_external: true      # Permits invited EXTERNAL guests with a valid channel token
      presence: true
      client_publish: true      # Enables rate-limited ephemeral typing indicators / cursors
      history_size: 50
      history_ttl_seconds: 600
```

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `pattern` | `string` | — | Relative channel glob scoped under `inst:<installation_id>:<pattern>`. |
| `required_permission` | `string` | `""` | OPA/PDP permission checked when `auth_mode: "permission"`. |
| `auth_mode` | `string` | `"permission"` | `"permission"` (coarse RBAC) or `"channel_token"` (per-room Ed25519 JWT minted via `RealtimeService/MintChannelToken`, revocable instantaneously via `RevokeChannelMember`). |
| `allow_external` | `bool` | `false` | Explicit opt-in allowing `EXTERNAL` guest principals to subscribe/publish on this channel. |
| `presence` | `bool` | `false` | Enables Centrifugo presence tracking (`useNtrPresence`). |
| `client_publish` | `bool` | `false` | Enables rate-limited ephemeral client-to-client broadcasts (typing indicators, cursors — never persisted). |
| `history_size` | `uint32` | `0` | In-memory replay ring buffer size for reconnect recovery. |
| `history_ttl_seconds` | `uint32` | `0` | Retention TTL for channel replay history. |

---

## 10. `extensions`

### `extensions.activity_types[]` (Phase 50)
Registers structured cross-system activity event types shown as filter chips and rich cards inside `<NtrActivityTimeline />`:

```yaml
extensions:
  activity_types:
    - event_type: crm.call_logged
      label: Call logged
      label_i18n:
        fr: Appel enregistré
      icon: phone
      color: "#0EA5E9"
      card_slot_id: crm-call-activity-card
      default_visibility: INTERNAL_ONLY # INTERNAL_ONLY | SHARED_WITH_GUESTS | SOURCE_SYSTEM_ONLY
```

### Other Extension Blocks
- **`extensions.notification_channels[]`** (`ADR-45`): `channel_type`, `display_name`, `icon`, `deliver_rpc`, `test_rpc`, `supports_user_target`, `supports_group_target`.
- **`extensions.directory_namespaces[]`** (`ADR-46`): `namespace`, `description`, `requests_user_provisioning` — populates verified `data.ntr.base.principal_attr("<ns>.<key>")` attributes.
- **`extensions.file_previewers[]`** (`ADR-48`): `id` (unique), `display_name`, `mime_types[]`, `extensions[]` (at least one of `mime_types` or `extensions` required), `export_name` (required), `mode` (`"inline"` default \| `"fullscreen"`), `priority`.
- **`extensions.document_processors[]`** (`ADR-48`): `id` (unique), `display_name`, `mime_types[]` (required), `trigger` (`"on_demand"` default \| `"on_upload"`), `target_rpc` (must start with `'/'`), `indexes_search_text`, `produces_thumbnail`.

---

## 11. `feature_gates`, `seeding` & `access_defaults`

```yaml
feature_gates:
  - key: starter.bulk_export
    description: Enable bulk CSV export in Starter System.
    default_enabled: true
    parent_key: ""

seeding:
  supported: true
  service_rpc: ntr.dev.v1.SeedService/Seed
  profiles: ["minimal", "realistic"]

access_defaults:
  suggested_audience: assigned_only # assigned_only (default) | all_internal | all_users
  default_role: starter.viewer
  rationale: Start with least-privilege assigned access until an Admin grants broader access.
```

> **`access_defaults` is strictly advisory:** Core IAM pre-fills the install approval dialog with `suggested_audience` (`assigned_only`, `all_internal`, or `all_users`) and `default_role` (from `policies/roles.yaml`), but an Instance Admin must explicitly approve access at install time.

---

## 12. `connectors`, `storage_providers`, `ai_providers`, `ai_usage` & `public_sharing`

```yaml
connectors:
  - key: quickbooks
    display_name: QuickBooks Online
    auth_kind: oauth2_pkce          # oauth2_pkce | api_key | custom_provider
    scope: workspace                # workspace | user
    authorize_url: https://appcenter.intuit.com/connect/oauth2
    token_url: https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer
    oauth_scopes: ["com.intuit.quickbooks.accounting"]
    allowed_hosts: ["quickbooks.api.intuit.com"]
    allow_raw_token_access: false   # true triggers high-severity Admin approval gate
    custom_flow_rpc: ""
    icon: receipt
    description: Sync invoices and ledger entries with QuickBooks Online.

storage_providers:
  - key: google-drive
    display_name: Google Drive
    icon: hard-drive
    connection_scope: user          # user | workspace
    connector_key: google_workspace
    target_service: ntr.core.storage.v1.StorageProviderService
    capabilities: ["list", "read", "search", "thumbnail", "watch_changes"]

ai_providers:
  - key: custom-llm
    display_name: Custom LLM Provider
    target_service: ntr.core.ai.v1.AIModelProviderService
    capabilities: ["chat", "stream", "structured_json", "embedding", "transcription", "vision"]
    # Add decisions only for providers implementing ProviderDecide.
    icon: brain

ai_usage:
  capabilities: ["fast", "reasoning", "embedding"] # fast | reasoning | embedding | transcription | vision | decisions
  default_monthly_token_limit: 5000000

public_sharing:
  enabled: true
  public_bundle_entry: /ui/dist/entry.js # optional; defaults to ui.bundle
  public_export: PublicShareView         # optional; defaults to "PublicShareView"
  supports_collections: true
  supports_write: false                  # requires double opt-in at PDP & share link
```

---

## 13. Complete `ntr lint` Rule Reference

Running `./ntr lint .` (or `make lint`) enforces every check below and fails fast before `make push`:

1. **YAML & Protobuf Schema (`pkg/manifest.ParseYAML`):**
   - Rejects unknown fields (`DiscardUnknown: false`), empty files, or non-mapping roots.
   - Enforces `api_version == "ntr.core/v1"`, valid `system.id`, non-empty `system.display_name`, valid SemVer `system.version` & `system.min_core_version`, valid 6-digit `#RRGGBB` hex `accent_color` / `accent_color_dark`, valid `lively_style`, and at least one icon source when `branding.icon` is specified.
   - Enforces `network.egress[]` (`host`, `1 <= port <= 65535`, non-empty `reason`), `webhooks.inbound[]` (`path` starts with `/`, non-empty `handler_rpc`), `workloads.*` (`kind`, `image`, `port` for `grpc_service`, `schedule` for `cron`, `replicas.min <= replicas.max`), and valid `dependencies.hard/soft[].system` IDs.
   - Enforces `ui.slots[]` unique `slot_id`, `export_name`/`component_export` (except `entity_action`), `ntr://` prefix on `target_urn_pattern` & `urn_prefix`, leading `/` or `http(s)://` on `url_patterns`, valid `preferred_size` (`sm|md|lg`), valid `target_system`, and valid `entity_action` fields (`action_kind` in `quick_create|navigate|rpc`, `url_template` for `navigate`, leading `/` on `target_rpc` for `rpc`).
   - Enforces `ui.actions[]` unique `id`, `label`, `target_rpc` (leading `/`) or `navigate_path`, and valid `inputs[]` (`name`, `label`, `kind`, non-empty `options` for `select`).
   - Enforces `extensions.file_previewers[]` and `extensions.document_processors[]` unique `id`, required fields, valid `mode`/`trigger`, and leading `/` on `target_rpc`.
2. **Seeding Advisory Warning:** Warns (non-fatal) if `seeding.supported` is false.
3. **Custom SVG XSS Sanitization (`svgsanitize.Validate`):** If `system.branding.icon.custom_svg_path` is set, verifies the file exists, is `<= 32 KB`, has a `viewBox`, and contains zero `<script>`, `javascript:`, `<iframe>`, or `on*` event attributes.
4. **Rolling DDL Safety (`manifest.ValidateRollingMigrationSQL`):** When `infrastructure.postgres.upgrade_strategy: rolling`, scans all `*.sql` files in `migrations_dir` (stripping SQL comments) and rejects `DROP COLUMN`, `DROP TABLE`, `ALTER TYPE`, and `RENAME COLUMN` / `RENAME TO`. For **Phase 2 Expand-and-Contract** cleanup (only after a prior release has already removed every runtime Go, Proto, and Rego reference to an unused table or column), add a standalone `-- ntr:contract-drop` comment line to that migration file to permit `DROP TABLE` / `DROP COLUMN` under `rolling` (`ALTER TYPE` and `RENAME` remain forbidden).
5. **OPA Policy Tests:** If `policies/` exists, automatically runs `opa test policies/`.

## Home dashboard widgets

Read [Widgets](https://os.ntr.dev/docs/widgets.md) before implementing a provider. Use the inventory provider in `system.ntr.yaml` and `ui/src/index.tsx` as a working example.

- **12-column grid (`width: 1..12`, `height: 1..8`):** Declare `default_size` plus either continuous `min_size` / `max_size` bounds or discrete `supported_sizes` presets.
- **Chrome modes (`chrome`):** `"standard"` (default padded card), `"bleed"` (zero-padding edge-to-edge card for charts/maps), or `"frameless"` (borderless transparent canvas).
- **Spotlight mode (`expandable: true`):** Lets users elevate a widget above the blurred dashboard (`expanded`, `expandedDetail`, `setExpanded` in `useNtrWidget()`).
- **Shared timeframe (`subscribes_timeframe: true`):** Surfaces the dashboard timeframe bar (`7d | 30d | 90d | ytd`) and exposes `timeframe` in `useNtrWidget()`.
- **Power-aware & realtime queries:** `useNtrWidgetQuery(key, load, { refreshMs, invalidateOn: ["channel"] })` automatically adapts polling to tab visibility / power mode and refetches on realtime channel pushes.
- Prefer the shared `NtrWidget*` and Arc data-viz primitives (`NtrGauge`, `NtrMetricCard`, `NtrSparkline`, `NtrAnimatedCounter`, `NtrTextShimmer`, `NtrLineChart`, `NtrBarChart`, `NtrDonutChart`, `NtrSplitBar`, `NtrActivityHeatmap`, `NtrRealtimeStream`) from `@ntr-os/ui`. Define settings in Protobuf, keep previews 100% synthetic, and enforce authorization on every backend read/action.
