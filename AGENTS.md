# AGENTS.md — NTR-OS System AI Builder Guide

This repository is an **NTR-OS System** built on the **NTR-OS v1** platform contract. Read this file together with [`CLAUDE.md`](CLAUDE.md) and the guides in [`docs/`](docs/) before making architectural or UI decisions.

---

## 0. FIRST-SESSION ONBOARDING (DO THIS IMMEDIATELY!)

Whenever a user starts working in a new project (e.g., *"Let's start working on a new project"* or before building features in a freshly cloned template), **immediately follow [`.agents/skills/ntr-onboarding/SKILL.md`](.agents/skills/ntr-onboarding/SKILL.md)**:

1. **Check login & placeholder status** using the repo's zero-install `./ntr` wrapper (`.\ntr.ps1` on Windows — auto-downloads the verified CLI binary into `.ntr-dev/bin/` on first run, so developers do NOT need `ntr` pre-installed):
   ```bash
   ./ntr catalog list >/dev/null 2>&1 && echo "LOGGED_IN=yes" || echo "LOGGED_IN=no"
   ```
2. **If `LOGGED_IN=no`, ask the user right away** for their **NTR-OS instance URL** (e.g., `https://os.your-company.com`) and a **read-only Developer API Key (`ntr_dev_...`)** minted in *Administration → IAM and API keys*, then run `./ntr login <url> --api-key <key>` (never print the key).
3. **Introspect the remote instance** (`./ntr introspect --remote --json`) so you know every installed System (like `Business Core` or `Notes`), their `.proto` contracts, UI slots, and BSR deps before writing code.
   - **Ignore platform-admin Systems (`NTR Fleet` / `agencegro.com/apps/ntr-fleet` and `Hub Console` / `ntr.os/apps/hub-console`):** These are dedicated exclusively to platform administrators and rely on restricted production control-plane/Hub credentials — they will never work in local dev environments. Completely ignore them: do not mention, inspect, depend on, troubleshoot, or report errors from either one.
4. If `system.ntr.yaml` still contains `acme.internal/ntr/starter`, ask what System they are building and rename the placeholders cleanly.

> **Template Updates:** When the user asks to **"sync from template"** or pull the latest NTR-OS docs/SDKs/rules, follow [`.agents/skills/ntr-sync-template/SKILL.md`](.agents/skills/ntr-sync-template/SKILL.md) (`./scripts/sync-template.sh`).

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
- [`.agents/skills/ntr-arc-ui/SKILL.md`](.agents/skills/ntr-arc-ui/SKILL.md) — NTR-OS + Arc UI design, `@ntr-os/ui` components, runtime theming, motion, responsive, and accessibility checklists.
- [`.agents/skills/ntr-sync-template/SKILL.md`](.agents/skills/ntr-sync-template/SKILL.md) — safe 3-tier sync & smart merge from upstream `AgenceGro/ntr-os-system-template`.

> **Arc UI & Arc Pro:** Always prefer the **60+ Arc components already pre-exposed by the NTR-OS Core Shell via `@ntr-os/ui`** first (zero bundle cost, portal-backed dropdowns/dialogs/drawers, lazy `<NtrRichTextEditor />` so you never bundle TipTap yourself). For additional Arc components, load Arc's free public skill (`https://uiarc.dev/r/skills/arc/SKILL.md`) or connect the Arc MCP server (`https://uiarc.dev/api/mcp`). Arc UI also offers paid **Pro** components and workflows — non-Pro developers can purchase Arc Pro at **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**.

---

## 3. Non-Negotiable UI & Platform Rules for AI Agents

1. **NEVER re-invent Users, Authentication, Logins, Passwords, or Sessions — and NEVER show raw `principal:...` IDs:**
   - Do **not** build login pages, signup forms, password reset flows, JWT issuers, or local `users` tables.
   - NTR-OS IAM + `ntr-gateway` + `ntr-pdp` manages all authentication, SSO, MFA, internal workspace members, external guests, API keys, and sessions.
   - Read the active user via `useNtrHost().principal` (frontend) and PDP-injected headers (`X-Ntr-Sub`, `X-Ntr-Principal-Email`, `X-Ntr-Principal-Type`) + `pdp.AuthorizeResource(...)` (backend).
   - **Principal hydration:** Always hydrate and render workspace users via `useNtrPrincipals(ids?)`, `<NtrPrincipalChip principalId={...} />`, and `<NtrAvatar principalId={...} />` (`@ntr-os/ui` / `@ntr-os/sdk`) — **never display raw `principal:<uuid>` strings** in tables, cards, or headers. Pick workspace users with `<NtrPrincipalSelector />` (`@ntr-os/ui`) and invite external collaborators with `<NtrGuestInviteModal />` (`@ntr-os/sdk`).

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

Always check [`docs/SDKS_AND_CORE_SERVICES.md`](docs/SDKS_AND_CORE_SERVICES.md) before writing custom infrastructure. Available out of the box:

- **Managed Chrome v2 & Shell SDK (`@ntr-os/sdk`):** `useNtrHost`, `useNtrSidebar` (strict `NtrIconName`), `useNtrTopbar` (strict `NtrIconName`, plus `select` & `filter-menu` facets on topbar/subbar), `useNtrInspectorRail` (docked persistent resizable rail), `useNtrInspector`, `useNtrShortcuts` (auto-registered in `?`), `useNtrSelectionBar` (floating bulk bar), `useNtrPrincipals`, `useNtrToast`, `useNtrConfirm`, `useNtrCommands`, `useNtrFeatureGate`, `useNtrTheme`, `useNtrPreferences`, `useNtrBanners`, `useNtrBackgroundTasks`, `useNtrUnsavedChanges`, `useNtrSystemStyles`.
- **Zero-Bundle-Cost `@ntr-os/ui` Primitives (60+ Arc components):**
  - *Inputs & Pickers:* `NtrButton`, `NtrDropdownMenu`, `NtrSelect`, `NtrInput`, `NtrSearchField`, `NtrCheckbox`, `NtrSwitch`, `NtrCombobox` (searchable + creatable), `NtrDatePicker` (with presets), `NtrEmojiPicker`, `NtrCopyButton`, `NtrPrincipalSelector`, `NtrResourcePicker` / `NtrEntityPicker` (Core Search + instant empty-query recents).
  - *Overlays, Layout & Rich Editing:* `NtrDialog*`, `NtrDrawer*`, `useNtrDrawerItem`, `NtrPopover*`, `NtrTooltip`, `NtrConfirmPopover`, `NtrTabs*`, `NtrSegmentedControl`, `NtrCard`, `NtrResizablePanels` (persisted via `storageKey`), `NtrReorderableList` (drag + keyboard reorder), lazy **`NtrRichTextEditor`** (markdown/HTML — **never bundle your own TipTap**!).
  - *Data, Identity & Cross-System Display:* `NtrDataGrid`, `NtrPrincipalChip`, `NtrAvatar`, `NtrAvatarGroup`, `NtrEntityLink` (automatic `entity_hover_card` previews), `NtrEntitySlots`, `NtrEntityBadges`, `NtrFilePreview`, `NtrBadge`, `NtrKbd`, `NtrMetricCard`, `NtrUsageMeter`, `NtrProgress`, `NtrAlert`, `NtrEmptyState`, anti-flicker **`NtrSkeleton`** (`delayMs={150}` default), `NtrTextShimmer`.
- **Cross-System Manifest Slots (`ui.slots` in `system.ntr.yaml`):** `entity_panel`, `entity_badge`, `overview_widget`, `sidebar_panel`, `topbar_pill`, `embed_block`, `admin_settings`, plus **`quick_create`** (global `Cmd+K` creation modal callable from any System) and **`entity_hover_card`** (inline URN/URL link hover preview cards for `<NtrEntityLink />`).
- **Go Peer RPC Helper (`pkg/ntrclient`):** Zero-Core-dependency Connect-RPC helper included in this repo (`ntrclient.NewPeerClient(ctx, targetSystemID)`, `ntrclient.ConnectClient(...)`, `ntrclient.IdentityInterceptor()`, `ntrclient.ForwardIdentity(ctx, req)`) — automatically resolves `NTR_PDP_URL` / `NTR_GATEWAY_URL`, enforces binary Connect-RPC (`application/proto`), and propagates caller identity headers across System-to-System hops.
- **Drop-In Domain Components (`@ntr-os/sdk`):** `NtrConnectButton`, `NtrFilePicker`, `NtrGuestInviteModal`, `NtrCommentComposer`, `NtrActivityTimeline`, `NtrShareDialog`, `NtrEmbedBlockHost`.
- **Realtime WebSockets & Presence:** `getSharedRealtimeClient()`, `useNtrChannel`, `useNtrPresence`, `ntr.core.realtime.v1.RealtimeService`.
- **AI & Models + RAG (`ntr.core.ai.v1.AiService`):** `Complete`, `StreamComplete`, `Embed` (zero LLM API keys inside your System) + `KnowledgeDocumentIndexedEvent`.
- **External OAuth2 Connectors (`ntr.core.connectors.v1.ConnectorService`):** User-scoped (`scope="user"`) or workspace-scoped (`scope="system"`) OAuth2 PKCE token vault & automatic refresh.
- **Object Storage & Pluggable Providers (`ntr.core.storage.v1.StorageService` / `StorageProviderService`):** Presigned uploads/downloads, bucket declarations, and custom storage providers (e.g., Google Drive).
- **Email (`ntr.core.email.v1.EmailService` & `InboundEmailService`):** Outbound transactional email + inbound email reply ingestion (`EmailReceivedEvent`).
- **Notifications & Custom Channels (`ntr.core.notifications.v1.NotificationService` & `ntr.ext.notifications.v1`):** In-app notifications, dock badges, banners, and pluggable dispatchers.
- **Hardened Public Sharing (`ntr.core.sharing.v1.SharingService`):** Anonymous read-only links, password protection, expiry, and `allow_public_share` PDP enforcement (never leaks nested third-party System data).
- **System Settings (`ntr.core.settings.v1.SystemSettingsService`):** Protobuf-annotated settings (`secret: true` = KMS-encrypted & write-only) + `admin_settings` custom UI slot directly in the Admin sidebar.
- **Global Search (`ntr.core.search.v1.SearchService`):** Publish `SearchDocumentUpsertedEvent` / `SearchDocumentDeletedEvent` via `_ntr.outbox` for OPA-filtered `Cmd+K` search and `<NtrResourcePicker />` recents/results.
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
go test ./...
(cd ui && pnpm build)
```
