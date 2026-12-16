# AGENTS.md — NTR-OS System AI Builder Guide

> **System scope** — Work only in this System and the environment authorized by the user. Preserve caller identity. Use documented peer APIs. Leave Core, other Systems, shared infrastructure and production data untouched. Never request credentials in chat.
>
> [Core APIs](https://os.ntr.dev/docs/api/index.json) · [Go SDK](https://os.ntr.dev/docs/sdk/go/index.json) · [TypeScript SDK](https://os.ntr.dev/docs/sdk/typescript/index.json) · [Full Markdown](https://os.ntr.dev/llms-full.txt)
>
> For [live agent presence](https://os.ntr.dev/docs/agents.md), pass a canonical resource URN to a managed topbar presence item with `members: []` and `agentStyle: "auto"`. Use `session.recentSteps ?? []` for custom views. Keep agent progress private to authorized viewers.
>
> Match the target Core publication, including its timestamp. Follow the indexed URL with `.md` or `.json`. Call only listed System operations with the required grants. Implement provider callbacks only when assigned. Stop and report missing capabilities, even if a generated client exposes more methods.
>
> [Public handbook](https://os.ntr.dev/docs) · [Rules for agents](https://os.ntr.dev/docs/scope.md) · [Markdown index](https://os.ntr.dev/llms.txt) · [Core changelog](https://os.ntr.dev/docs/changelog)

This repository is an **NTR-OS System** built on the **NTR-OS v1** platform contract. Read this file together with [`CLAUDE.md`](CLAUDE.md) and the guides in [`docs/`](docs/) before making architectural or UI decisions.

---

## 0. FIRST-SESSION ONBOARDING (DO THIS IMMEDIATELY!)

Whenever a user starts working in a new project (e.g., *"Let's start working on a new project"* or before building features in a freshly cloned template), **immediately follow [`.agents/skills/ntr-onboarding/SKILL.md`](.agents/skills/ntr-onboarding/SKILL.md)**:

1. **Check login & placeholder status** using the repo's zero-install `./ntr` wrapper (`.\ntr.ps1` on Windows — auto-downloads the verified CLI binary into `.ntr-dev/bin/` on first run, so developers do NOT need `ntr` pre-installed):
   ```bash
   ./ntr catalog list >/dev/null 2>&1 && echo "LOGGED_IN=yes" || echo "LOGGED_IN=no"
   ```
2. If authorized discovery needs login, have the developer run `./ntr login https://<their-instance>` locally and complete browser sign-in.
3. **Introspect the remote instance** (`./ntr introspect --remote --json`) so you know every installed System (like `Business Core` or `Notes`), their `.proto` contracts, UI slots, and BSR deps before writing code.
   - **Ignore platform-admin Systems (`NTR Fleet` / `agencegro.com/apps/ntr-fleet` and `Hub Console` / `ntr.os/apps/hub-console`):** These are dedicated exclusively to platform administrators and rely on restricted production control-plane/Hub credentials — they will never work in local dev environments. Completely ignore them: do not mention, inspect, depend on, troubleshoot, or report errors from either one.
4. If `system.ntr.yaml` still contains `acme.internal/ntr/starter`, ask what System they are building and rename the placeholders cleanly.

> **Proactive NTR-OS Update Check:** At the start of a new work session (if `.ntr-dev/update-status.json` is missing or older than 6 hours), run `./ntr updates --agent-hint` (or check `core_get_platform_updates` via MCP). Whenever an `[NTR-OS Update Available]` notice appears:
> 1. Summarize what's new for the developer in **1–2 plain, jargon-free sentences** (skip terms like SHA, BSR, or Tier 2) and ask: *"Want me to pull this NTR-OS update into your project?"*
> 2. If they say **yes**, follow [`.agents/skills/ntr-sync-template/SKILL.md`](.agents/skills/ntr-sync-template/SKILL.md) (runs `./ntr upgrade`, smart-merges any staged Tier 2 files in `.ntr-dev/template-sync/tier2.diff`, and verifies).
> 3. If they say **not now / later**, run `./ntr updates --dismiss` so it stays quiet until the next Core release.
>
> **Pulling Latest NTR-OS Updates:** When the user asks to **"pull the latest changes from NTR-OS"**, **"update NTR-OS"**, or **"sync from template"**, follow [`.agents/skills/ntr-sync-template/SKILL.md`](.agents/skills/ntr-sync-template/SKILL.md) — it runs `./ntr upgrade` (CLI wrapper, Tier 1 template files, Core & peer Docker images, BSR `.proto` deps, and publication baseline) and guides smart-merging any Tier 2 hybrid files.

---

## 1. What NTR-OS Is & Where This System Runs

- **NTR-OS** is an enterprise application operating system that hosts modular business apps (**Systems**) inside a unified Web Shell, Identity/IAM plane, Zero-Trust OPA/PDP authorization mesh, Event Bus (PostgreSQL Outbox + NATS JetStream), and Kubernetes runtime (`ntr-operator`).
- **HOSTED EXCLUSIVELY INSIDE NTR-OS:**
  - **NEVER** add Vercel, Railway, Netlify, Render, Fly.io, Heroku, Supabase, Firebase, or external cloud hosting configuration.
  - **NEVER** introduce Next.js, Remix, Nuxt, Astro, Express, Fastify, or any server-side JavaScript runtime.
  - This System ships as **one hardened distroless Docker container**: a Go Connect-RPC backend bound strictly to `127.0.0.1:9090` (behind the Core-injected `ntr-pdp` sidecar) + a pure static React/TypeScript ESM bundle (`ui/dist/entry.js`) embedded via `//go:embed ui/dist`.

---

## 2. Recommended Stack & Bundled Arc UI Skills (Auto-Use)

Use the canonical NTR-OS stack:
- **Frontend:** React + TypeScript static ESM bundle + **Arc UI** (`@ntr-os/ui` Shell bridge + Arc UI library).
- **Backend:** Go + binary Connect-RPC (Protobuf) + PostgreSQL + Transactional Outbox + OPA Rego v1.

### Always Load the Bundled NTR-OS Skills Automatically
This repository includes first-party skills directly under `.agents/skills/` — **read and apply them automatically without waiting to be prompted**:
- [`.agents/skills/ntr-onboarding/SKILL.md`](.agents/skills/ntr-onboarding/SKILL.md) — first-session NTR-OS login, remote introspection, and project scaffolding.
- [`.agents/skills/ntr-dev/SKILL.md`](.agents/skills/ntr-dev/SKILL.md) (**NTR-Dev**) — reuse-first shared local NTR-OS stack (`~/.ntr/local` on `http://localhost:8080`), zero-rebuild Vite HMR hot-attach (`ntr dev attach . --ui-only` / full-stack), realistic Core + System seeding, and instant persona switching (`/_ntr/dev/login`).
- [`.agents/skills/ntr-ui/SKILL.md`](.agents/skills/ntr-ui/SKILL.md) (**NTR-UI**) — spatial grid, control height parity, component-reuse, transparent `/arc-pro` delegation, runtime theming, and real-environment visual verification (`pnpm ui:audit`, integrated browser, or real Chrome — never `*.preview.tsx` fixtures).
- [`.agents/skills/ntr-sync-template/SKILL.md`](.agents/skills/ntr-sync-template/SKILL.md) — safe 3-tier sync & smart merge from upstream `AgenceGro/ntr-os-system-template`.

> **Arc UI, `/arc-pro` & Visual Verification:** Always prefer the **60+ Arc components already pre-exposed by the NTR-OS Core Shell via `@ntr-os/ui`** first (zero bundle cost, portal-backed dropdowns/dialogs/drawers, lazy `<NtrRichTextEditor />` so you never bundle TipTap yourself). Whenever the **`arc-pro` skill or Arc MCP** (`https://uiarc.dev/api/mcp`) is available in your environment, **invoke `/arc-pro` transparently** for page planning, building, refactoring, and audits (while preserving NTR-OS Managed Chrome v2 invariants). Non-Pro developers can use Arc's free skill (`https://uiarc.dev/r/skills/arc/SKILL.md`) or purchase Arc Pro at **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**. Before verifying UI changes, ask the developer upfront whether they want **Autonomous** (`pnpm ui:audit <route> --themes=light,dark --widths=1440,680 --strict` against real `http://localhost:8080` in `prefers-reduced-motion: reduce`), **Interactive — Integrated Browser**, or **Interactive — Real Chrome** (`chrome-devtools` MCP).

---

## 3. Non-Negotiable UI & Platform Rules for AI Agents

0. **MANDATORY — ENGLISH ONLY FOR ALL CODE, SCHEMA & PROTOCOL SYMBOLS (Even When Prompted in French):**
   - **NEVER** write French (or non-English) technical identifiers, even if the developer chats with you in French or describes domain concepts in French.
   - **Strictly English everywhere:** file & directory names, Go/TypeScript packages, classes, structs, interfaces, types, functions, methods, React components, hooks, props, variables, constants, CSS classes & tokens; Protobuf packages, services, RPCs, messages, fields, enums; **MCP tool names & parameter names** (`(.ntr.mcp.v1.tool)`); **database schemas, tables, columns, indexes, constraints, and SQL migration names**; `system.ntr.yaml` keys, resource classes, URN types, event names, permission keys, Rego rules, URL routes, and git commits.
   - **Where French (and other languages) belong:** **ONLY** in user-facing UI strings inside `ui/locales/fr.json` (paired with `ui/locales/en.json` via `useNtrT` / `<NtrTrans />`) and localized user-facing backend messages keyed by `X-Ntr-Locale`.

1. **NEVER re-invent Users, Authentication, Logins, Passwords, or Sessions — and NEVER show raw `principal:...` IDs:**
   - Do **not** build login pages, signup forms, password reset flows, JWT issuers, or local `users` tables.
   - NTR-OS IAM + `ntr-gateway` + `ntr-pdp` manages all authentication, SSO, MFA, internal workspace members, external guests, API keys, and sessions.
   - Read the active user via `useNtrHost().principal` (frontend) and PDP-injected headers (`X-Ntr-Sub`, `X-Ntr-Ptype`, `X-Ntr-Internal-Jwt`, `X-Ntr-Permissions`, `X-Ntr-Locale`) + `pdp.AuthorizeResource(...)` (backend). See [`docs/REGO_AND_SECURITY_REFERENCE.md`](docs/REGO_AND_SECURITY_REFERENCE.md) for the exact OPA Rego `input.jwt.*` schema.
   - **Principal hydration (guest-safe):** Always hydrate and render workspace users via `useNtrPrincipals(ids?)` (backed by `IamService/BatchResolvePrincipals`, `allow_external: true`), `<NtrPrincipalChip principalId={...} />`, and `<NtrAvatar principalId={...} />` (`@ntr-os/ui` / `@ntr-os/sdk`) — **never display raw `principal:<uuid>` strings** in tables, cards, or headers. Pick workspace users with `<NtrPrincipalSelector />` (`@ntr-os/ui`) and invite external collaborators with `<NtrGuestInviteModal />` (`@ntr-os/sdk`).

2. **NEVER render a second application sidebar or custom Chrome controls (use Managed Chrome v2):**
   - The NTR-OS Core Shell **already provides** the far-left Systems Dock and the collapsible Managed Main Menu sidebar.
   - Drive the Shell's sidebar declaratively via `useNtrSidebar(config)` and drive the Shell's top bar (breadcrumbs, action buttons, toggles, segmented controls, `select` & `filter-menu` facets in topbar/subbar, overflow menus, presence avatars) via `useNtrTopbar(config)`.
   - **Strict `NtrIconName` union:** All icon fields on `useNtrSidebar`, `useNtrTopbar`, `useNtrInspectorRail`, and `useNtrSelectionBar` accept the strict `NtrIconName` union (in `ui/src/ntr-env.d.ts`). Type configs with `useMemo<NtrSidebarConfig>` / `useMemo<NtrTopbarConfig>` so TypeScript catches invalid icon names at compile time.
   - **Docked right inspector, shortcuts & bulk actions:** Use `useNtrInspectorRail(config)` for a docked, resizable, persistent right inspector rail (auto-injects a topbar toggle button), `useNtrShortcuts(bindings)` to register view keyboard shortcuts (auto-listed in the Shell `?` shortcuts modal), and `useNtrSelectionBar(config)` for the floating bulk-action bar (auto-hides when `count <= 0`). Only render an inner outline inside the canvas when strictly content-contextual.

3. **ALWAYS favor the runtime NTR-OS theme & skin:**
   - Never hardcode light-only `#ffffff` / `#f8fafc` / `#111827` colors, custom dark-mode switches, or competing fonts.
   - Use NTR-OS / Arc runtime CSS custom properties (`--background`, `--surface`, `--surface-raised`, `--surface-muted`, `--foreground`, `--text-secondary`, `--text-muted`, `--border`, `--border-subtle`, `--accent`, `--accent-subtle`, `--accent-foreground`, `--success`, `--warning`, `--danger`, `--font-body`, `--font-mono`, `--radius-control`, `--radius-panel`, `--radius-surface`) so Light/Dark mode, density (`comfortable` / `compact`), and workspace styling remain 100% consistent across all Systems.
   - Put `overflow: hidden` on rounded card surfaces (`border-radius: 16px`) containing tables so table headers never bleed outside rounded corners (all `@ntr-os/ui` dropdowns/selects render in body portals so they never clip).

4. **NEVER duplicate Business Core entities (`ntr.os/apps/business-core` `v0.2.0+` ERP Party Model):**
   - Never create local `clients`, `companies`, `organizations`, `suppliers`, `contacts`, `people`, `contracts`, or `projects` tables.
   - Business Core models organizations (including internal legal entities) and people under a single canonical **`Party`** supertype (`ntr://ntr.os/apps/business-core/party/<uuid>`) with extensible Party Roles, Commercial Accounts, temporal Party Relationships, unified Contact Mechanisms, dual-party Contracts, and Projects.
   - Depend on `ntr.os/apps/business-core`, store only canonical UUIDv7 IDs/URNs, hydrate via `PartyService/BatchGetParties` / `EngagementService`, subscribe to `PartyMergedEvent`, and use **`<NtrResourcePicker />`** / **`<NtrEntityPicker />`** (backed by Core Search with instant empty-query recents), **`<NtrEntityLink />`** (for inline URN/URL links with hover preview cards), and `entity_panel` / `entity_badge` / `entity_hover_card` UI Slots.

---

## 4. NTR-OS SDKs & Core Services (Use These First!)

Always check the authoritative handbooks in [`docs/`](docs/) before writing custom infrastructure:
- [`docs/SYSTEM_MANIFEST_REFERENCE.md`](docs/SYSTEM_MANIFEST_REFERENCE.md) — every `system.ntr.yaml` field, enum, slot placement, and `ntr lint` rule.
- [`docs/REGO_AND_SECURITY_REFERENCE.md`](docs/REGO_AND_SECURITY_REFERENCE.md) — exact OPA Rego `input.jwt` / `input.rpc` / `input.resource` schema, `policies/roles.yaml`, Headless UI access (`ui_required_permission`), and External Guest isolation.
- [`docs/BACKEND_RUNTIME_REFERENCE.md`](docs/BACKEND_RUNTIME_REFERENCE.md) — exact `_ntr.outbox` / `_ntr.inbox_dedupe` DDL, injected pod env vars, binary Connect-RPC headers, inbound webhooks/events, and live BSR discovery (`buf ls-files registry.os.ntr.dev/ntr/core`).
- [`docs/SDKS_AND_CORE_SERVICES.md`](docs/SDKS_AND_CORE_SERVICES.md) — complete frontend & backend Core Services reference:

- **Managed Chrome v2 & Shell SDK (`@ntr-os/sdk`):** `useNtrHost`, `useNtrSidebar` (strict `NtrIconName`), `useNtrTopbar` (strict `NtrIconName`, plus `select` & `filter-menu` facets on topbar/subbar), `useNtrInspectorRail` (docked persistent resizable rail), `useNtrInspector`, `useNtrShortcuts` (auto-registered in `?`), `useNtrSelectionBar` (floating bulk bar), `useNtrPrincipals` (guest-safe `BatchResolvePrincipals`), `useNtrAppBadge` (PWA badge sync), `useNtrToast`, `useNtrConfirm`, `useNtrCommands`, `useNtrFeatureGate`, `useNtrTheme`, `useNtrPreferences`, `useNtrUserState`, `useNtrPins`, `useNtrUserProfile`, `useNtrBanners`, `useNtrBackgroundTasks`, `useNtrUnsavedChanges`, `useNtrProminence` (zero-unmount prominent sidecar views for live calls/sessions with tinted topbar, Dock live dot, auto-split-to-right, and close guard), `useNtrSystemStyles`.
- **Internationalization (`@ntr-os/sdk` + `X-Ntr-Locale`, Phase 48):** `useNtrT(messagesOrSystemId)`, `<NtrTrans />`, `useNtrLocale()` (`locale`, `baseLocale`, `workspaceDefaultLocale`, `setLocale`, `formatDate`, `formatRelativeTime`, `formatNumber`, `formatCurrency`), `registerSystemTranslations`, `i18n` manifest block (`ui/locales/en.json`, `ui/locales/fr.json`), and backend `X-Ntr-Locale` / `ntrcore.LocaleFromContext(ctx)`.
- **Zero-Bundle-Cost `@ntr-os/ui` Primitives (60+ Arc components):**
  - *Inputs & Pickers:* `NtrButton`, `NtrDropdownMenu`, `NtrSelect`, `NtrInput`, `NtrSearchField`, `NtrCheckbox`, `NtrSwitch`, `NtrCombobox` (searchable + creatable), `NtrDatePicker` (with presets), `NtrDateReel` (3D momentum date/time drum), `NtrChipGroup` (spring filter chips), `NtrEmojiPicker`, `NtrCopyButton`, `NtrPrincipalSelector`, `NtrResourcePicker` / `NtrEntityPicker` (Core Search + instant empty-query recents).
  - *Overlays, Layout & Rich Editing:* `NtrDialog*`, `NtrDrawer*`, `useNtrDrawerItem`, `NtrPopover*`, `NtrTooltip`, `NtrConfirmPopover`, `NtrTabs*`, `NtrSegmentedControl`, `NtrCard`, `NtrResizablePanels` (persisted via `storageKey`), `NtrReorderableList` (drag + keyboard reorder), lazy **`NtrRichTextEditor`** (markdown/HTML — **never bundle your own TipTap**!).
  - *Data, Identity & Cross-System Display:* `NtrDataGrid`, `NtrLineChart`, `NtrSparkline`, `NtrGauge`, `NtrSplitBar`, `NtrAnimatedCounter`, `NtrPrincipalChip`, `NtrAvatar`, `NtrAvatarGroup`, `NtrEntityLink` (automatic `entity_hover_card` previews), `NtrEntitySlots`, `NtrEntityBadges`, `NtrEntityActions`, `NtrPinButton`, `NtrFilePreview`, `NtrBadge`, `NtrKbd`, `NtrMetricCard`, `NtrUsageMeter`, `NtrProgress`, `NtrAlert`, `NtrEmptyState`, anti-flicker **`NtrSkeleton`** (`delayMs={150}` default), `NtrTextShimmer`.
- **Cross-System Manifest Slots (`ui.slots` in `system.ntr.yaml`):** `entity_panel`, `entity_badge`, `entity_action`, `entity_hover_card`, `sidebar_panel`, `topbar_pill`, `embed_block`, `admin_settings`, `quick_create`, `user_profile_panel`, **`activity_card`** (supports `allow_unlicensed_render: true` + `canAccessSourceSystem` snapshot rendering), and **`activity_action`** (timeline header quick-actions).
- **Headless / API-Only System Access (Phase 49):** Optional `ui.ui_required_permission` + IAM 3-state Access Mode (`Full (UI + API)` / `API only (Headless)` / `No access`) hides Dock icons & standalone routes while keeping Connect-RPCs, Search, `<NtrResourcePicker />`, and embedded cross-system slots active.
- **Go Peer RPC Helper (`pkg/ntrclient`):** Zero-Core-dependency Connect-RPC helper included in this repo (`ntrclient.NewPeerClient(ctx, targetSystemID)`, `ntrclient.ConnectClient(...)`, `ntrclient.IdentityInterceptor()`, `ntrclient.ForwardIdentity(ctx, req)`, `ntrclient.LocaleFromContext(ctx)`) — automatically resolves `NTR_PDP_URL` / `NTR_GATEWAY_URL`, enforces binary Connect-RPC (`application/proto`), and propagates caller identity + `X-Ntr-Locale` headers across System-to-System hops.
- **Drop-In Domain Components (`@ntr-os/sdk`):** `NtrConnectButton`, `NtrFilePicker`, `NtrGuestInviteModal`, `NtrCommentComposer`, `NtrActivityTimeline` (rich cards, secondary URN roll-up, type filters, live updates), `NtrShareDialog`, `NtrEmbedBlockHost`.
- **Realtime WebSockets, Ed25519 Channel ACL & Presence:** `getSharedRealtimeClient()`, `useNtrChannel(ch, { getToken, onMessage })`, `useNtrPresence(ch, { getToken, state })`, `useNtrAppBadge(count)`, `ntr.core.realtime.v1.RealtimeService` (`Publish`, `Broadcast`, `MintChannelToken`, `RevokeChannelMember`).
- **Hybrid Mailbox Sync (`ntr.core.mailbox.v1.MailboxService` & `useNtrMailboxes()`, Phase 52):** Provider-abstracted Gmail (+ future Microsoft 365/Outlook) hybrid sync with federated Postgres FTS + live provider search, on-demand thread reading, selective URN linking, per-thread Private/Shared visibility, privacy exclusions, tracked-address delta sync, and real-mailbox Send/Reply/Draft.
- **AI & Models + RAG (`ntr.core.ai.v1.AiService`):** `Complete`, `StreamComplete`, `Embed` (zero LLM API keys inside your System) + `KnowledgeDocumentIndexedEvent`.
- **External OAuth2 Connectors (`ntr.core.connectors.v1.ConnectorService`):** User-scoped (`scope="user"`) or workspace-scoped (`scope="system"`) OAuth2 PKCE token vault & automatic refresh.
- **Object Storage & Pluggable Providers (`ntr.core.storage.v1.StorageService` / `StorageProviderService`):** Presigned uploads/downloads, bucket declarations, and custom storage providers (e.g., Google Drive).
- **Email (`ntr.core.email.v1.EmailService` & `InboundEmailService`):** Outbound transactional email + inbound email reply ingestion (`EmailReceivedEvent`).
- **Notifications & Custom Channels (`ntr.core.notifications.v1.NotificationService` & `ntr.ext.notifications.v1`):** In-app notifications, dock badges, banners, and pluggable dispatchers.
- **Hardened Public Sharing (`ntr.core.sharing.v1.SharingService`):** Anonymous read-only links, password protection, expiry, and `allow_public_share` PDP enforcement (never leaks nested third-party System data).
- **System Settings (`ntr.core.settings.v1.SystemSettingsService`):** Protobuf-annotated settings (`secret: true` = KMS-encrypted & write-only) + `admin_settings` custom UI slot directly in the Admin sidebar.
- **Global Search** requires the [permission-aware provider contract](https://os.ntr.dev/docs/search). Follow the [starter example](docs/examples/search-provider.go.example) and check both direct and live reads before exposing results.
- **Activity, Scheduler, Feature Gates, Webhooks, Audit & MCP:** `ntr.core.activity.v1`, `ntr.core.scheduler.v1`, `ntr.core.gates.v1`, `webhooks.inbound`, automatic PDP audit log, and `(.ntr.mcp.v1.tool)` automatic MCP tool exposure.
- **Local Dev CLI DX:** Run `./ntr --upgrade-wrapper && ./ntr dev refresh-core` anytime to upgrade the CLI binary and pull the latest Core + mirrored peer System container images; `ntr dev` automatically rebuilds `descriptors.pb` whenever `.proto` files change and mirrors full `NTR_DEV_SYSTEM_DIR` bucket, settings, and feature-gate registration parity locally.

---

## 5. Closed Verification Loop

Always run before finishing or pushing:
```bash
make proto-gen          # whenever proto/ changed
./ntr introspect .
./ntr lint .
opa test -v policies/
(cd ui && pnpm install --frozen-lockfile && pnpm build)
go test ./...
```

## Release & publish checklist

1. Set `system.version` and every `workloads.<name>.image` tag to the same new SemVer in `system.ntr.yaml`. Update `ui/package.json` if it tracks the release. Verify the registry, instance and Docker build context.
2. With CLI 0.3.0 or newer, run `./ntr release . --dry-run`. After publication is authorized, run `make release` to test, build, push and register. The default platforms are Linux AMD64 and ARM64.
3. For a prebuilt image, use the explicit alternative below. `./ntr push .` verifies existing images and registers the bundle and schemas. It does **not** build or push container images.
4. Check the printed `repository@sha256` for every workload against the previous catalog release. Have an administrator install or upgrade separately. See the [release instructions](docs/DEVELOPER_WORKFLOW.md#releasing-and-publishing-a-new-version).

```bash
# Alternative to make release for one shared image, using the exact manifest values.
set -eu
VER=$(yq -r '.system.version' system.ntr.yaml)
REF=$(yq -r '.workloads.api.image' system.ntr.yaml)
IMAGE=${REF%:*}
test "$REF" = "$IMAGE:$VER"
make lint test
buf build --as-file-descriptor-set -o descriptors.pb
docker buildx build --platform linux/amd64,linux/arm64 -t "$REF" --push .
DIGEST=$(docker buildx imagetools inspect "$REF" --format '{{json .Manifest}}' | jq -er .digest)
./ntr push . --image-digest "$IMAGE@$DIGEST"
```

## Home dashboard widgets

Read [Widgets](https://os.ntr.dev/docs/widgets.md) before implementing a provider. Use the inventory provider in `system.ntr.yaml` and `ui/src/index.tsx` as a working example. Prefer the shared `NtrWidget*` components and Core chart wrappers from `@ntr-os/ui` so future visual and accessibility improvements reach all Systems. Define settings in Protobuf. Only use synthetic previews. Check the viewing principal on every backend read and action. Migrate old overview slots explicitly.

## Core vs. System Boundary — Escalating Platform Features to NTR-OS Core

Many System builders are non-technical and may ask you to implement capabilities inside this System that really belong in **NTR-OS Core**. Be proactively vigilant for cross-cutting platform features and **do NOT silently hack a fragile System-side copy**:

- **Belongs in NTR-OS Core (flag & escalate):**
  - **Shell chrome & workspace UX:** Dock behavior, Managed Sidebar/Topbar capabilities, Split Views/Prominence, global `Cmd+K` palette features, global shortcuts, theming/density/branding, workspace-wide dashboards/widgets engine, global notifications/banners, or PWA/mobile chrome.
  - **Shared UI primitives (`@ntr-os/ui` / `@ntr-os/sdk`):** New reusable Arc/NTR-OS components, `NtrRichTextEditor` capabilities, universal file previewers, shared pickers (`NtrResourcePicker`, `NtrPrincipalSelector`, `NtrDatePicker`), `NtrDataGrid` engine enhancements, or new manifest UI slot types.
  - **Platform services & infrastructure:** Identity/IAM/SSO/MFA/guests/RBAC/OPA PDP, OAuth2 external connectors, hybrid mailbox/calendar/drive sync, object storage providers, AI model routing/RAG, realtime WebSockets/presence primitives, inbound/outbound email or webhook ingress, global search/indexing, scheduler/cron, feature gates, public sharing, audit logging, MCP gateway/agent presence, or `ntr` CLI / SDK / `ntr-operator` / BSR tooling.
  - **Canonical shared domain models:** Cross-system master data (e.g. Parties/Companies/Contacts/Contracts/Projects in `Business Core`, or platform-wide comments/activity/mentions).
- **Belongs in this System (build directly):** Domain-specific data models, business rules, workflows, reports, and views tailored to this System's problem domain built on top of Core primitives.

**When you spot a feature that belongs in NTR-OS Core:**
1. First verify it does not already exist in Core (`./ntr introspect --remote`, [`docs/SDKS_AND_CORE_SERVICES.md`](docs/SDKS_AND_CORE_SERVICES.md), `https://os.ntr.dev/llms.txt`).
2. Pause before coding a workaround and explain to the developer in **1–2 plain, non-technical sentences** why this belongs in **NTR-OS Core** (so every System benefits and nothing breaks on Core upgrades).
3. **Suggest opening an NTR-OS Core Feature Request Ticket** with a clear proposed title and summary.
4. Once the developer approves, submit it via the **NTR-OS MCP** (`ntr-os`) using **`tickets_submit_to_triage`**:
   - Leave `team_id` empty (`""`) so it routes straight to the default **NTR-OS (`NTR`)** triage queue.
   - Optionally look up the **`NTR-OS Core`** project via `tickets_list_projects` (`search_query: "NTR-OS Core"`) and pass its `business_project_id`.
   - Pass `title` (e.g. `"[Core] <concise capability>"`), `description_markdown` (System context, user problem, why it belongs in Core, proposed capability), `priority` (`PRIORITY_LOW` | `PRIORITY_MEDIUM` | `PRIORITY_HIGH`), and `source: "TICKET_SOURCE_MCP"`.
   - Return the created ticket key to the developer and ask whether to pause that sub-feature until Core ships it or build a minimal, clearly isolated interim placeholder.

## Reporting Agent Work on NTR-OS Tickets (MCP)

Whenever you are working on an **NTR-OS Tickets** ticket (e.g. `NTR-74`), use the **NTR-OS MCP** (`ntr-os`) to keep live agent presence and ticket status up to date throughout your run:

1. **Start presence when beginning work:** Call `core_agent_session_upsert` with a stable `client_session_id`, your `agent_name` / `provider` / `model`, the ticket's canonical `resource_urn` (from `tickets_get_ticket_by_key`, e.g. `ntr://ntr.os/apps/tickets/tickets/<id>`), an active `status` (`AGENT_SESSION_STATUS_ANALYZING` or `AGENT_SESSION_STATUS_WORKING`), a short non-sensitive `status_detail`, and `ttl_seconds` (e.g. `180`–`300`).
2. **Send regular progress heartbeats:** Renew the session and report phase transitions (analysis → implementation → testing/verification) via `core_agent_session_heartbeat` using the returned `session_id` before the TTL expires, updating `status` (`ANALYZING` / `WORKING` / `VERIFYING` / `WAITING_FOR_INPUT`) and `status_detail`. Never include secrets or private credentials in status text.
3. **Update the ticket at key milestones:** Move the ticket state as appropriate via `tickets_update_ticket` (e.g. `In Progress` → `QA`) and post concise progress or completion summaries via `tickets_add_comment`.
4. **Close the agent session when done (or blocked/stopping):** Always call `core_agent_session_end` with `session_id` once work finishes or hands off so stale live badges are cleared immediately.
