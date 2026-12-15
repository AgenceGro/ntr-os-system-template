# CLAUDE.md — NTR-OS System Authoring Rules

> **System scope** — Work only in this System and the environment authorized by the user. Preserve caller identity. Use documented peer APIs. Leave Core, other Systems, shared infrastructure and production data untouched. Never request credentials in chat.
>
> [Core APIs](https://os.ntr.dev/docs/api/index.json) · [Go SDK](https://os.ntr.dev/docs/sdk/go/index.json) · [TypeScript SDK](https://os.ntr.dev/docs/sdk/typescript/index.json) · [Full Markdown](https://os.ntr.dev/llms-full.txt)
>
> For [live agent presence](https://os.ntr.dev/docs/agents.md), pass a canonical resource URN to a managed topbar presence item with `members: []` and `agentStyle: "auto"`. Use `session.recentSteps ?? []` for custom views. Keep agent progress private to authorized viewers.
>
> Match the target Core publication, including its timestamp. Follow the indexed URL with `.md` or `.json`. Call only listed System operations with the required grants. Implement provider callbacks only when assigned. Stop and report missing capabilities, even if a generated client exposes more methods.
>
> [Public handbook](https://os.ntr.dev/docs) · [Rules for agents](https://os.ntr.dev/docs/scope.md) · [Markdown index](https://os.ntr.dev/llms.txt) · [Core changelog](https://os.ntr.dev/docs/changelog)

This repository is an **NTR-OS System** built to plug dynamically into an **NTR-OS** instance. Read [`AGENTS.md`](AGENTS.md) and [`docs/`](docs/) alongside these non-negotiable platform invariants before writing code.

---

## 0. FIRST-SESSION ONBOARDING & Platform Context (READ FIRST)

- **Instance discovery** — Use [onboarding](.agents/skills/ntr-onboarding/SKILL.md) for authorized remote discovery. Let the developer complete browser sign-in locally. Keep credentials private.
- **Proactive NTR-OS Update Check:** `.claude/settings.json` runs `./ntr updates --agent-hint` automatically at session start (and non-Claude agents should run it once per session if `.ntr-dev/update-status.json` is missing/stale). If `[NTR-OS Update Available]` appears, briefly pitch the new release in 1–2 plain, non-technical sentences and ask if the developer wants you to pull it; if they decline, run `./ntr updates --dismiss` to snooze until the next release.
- **Pulling Latest NTR-OS Updates / Syncing from Template:** When asked to **"pull the latest changes from NTR-OS"**, **"update NTR-OS"**, or **"sync from template"**, follow [`.agents/skills/ntr-sync-template/SKILL.md`](.agents/skills/ntr-sync-template/SKILL.md) — it runs `./ntr upgrade` (CLI binary, Tier 1 template files, local Core & peer Docker images, BSR `.proto` deps, and `.ntr-template.json` publication baseline) and guides smart-merging any staged Tier 2 files in `.ntr-dev/template-sync/tier2.diff`.
- **NTR-OS** is an enterprise application operating system. Systems are **NOT** standalone SaaS apps.
- **HOSTED ONLY IN NTR-OS:** Never add Vercel, Railway, Netlify, Render, Fly.io, Next.js, Remix, Express, Supabase, Firebase, or any external web/database/auth hosting. Your System compiles into a single hardened distroless container (Go Connect-RPC server on `127.0.0.1:9090` + embedded static React ESM UI in `ui/dist/`) orchestrated by `ntr-operator` inside NTR-OS.
- **Recommended Stack:** React + TypeScript static ESM UI with **Arc UI** (`@ntr-os/ui` + Arc library; Arc Pro available at **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**) and Go Connect-RPC backend with PostgreSQL + OPA Rego v1.
- **Bundled NTR-OS Skills (`NTR-UI`):** Always read and apply [`.agents/skills/ntr-ui/SKILL.md`](.agents/skills/ntr-ui/SKILL.md) before creating or revising UI — enforce its spatial grid, control height parity, and anti-recreation rules, **transparently invoke `/arc-pro` & Arc MCP (`https://uiarc.dev/api/mcp`) whenever available**, and visually inspect **full-page + cropped section screenshots in `prefers-reduced-motion: reduce` mode** (`.agents/skills/ntr-ui/references/visual-verify.md`) before accepting UI work.

---

## Hard Architectural Rules

0. **MANDATORY — English Only for All Code, Schema & Protocol Symbols:** Even when the user communicates in French (or any other language), **every technical identifier MUST be in English** — file/folder names, Go & TypeScript classes/structs/interfaces/functions/components/hooks/variables/CSS classes, Protobuf packages/services/RPCs/messages/fields/enums, **MCP tool names & arguments**, **database tables/columns/indexes/migrations**, URN resource classes, events, permissions, Rego rules, and routes. Put French and other user-facing languages **exclusively** in i18n bundles (`ui/locales/fr.json`, `ui/locales/en.json`) and `X-Ntr-Locale` responses — never in code or schema symbols.

1. **Protobuf, Binary Connect-RPC Only & `pkg/ntrclient`:** Define every API, Resource Class, Event, Settings schema, and MCP tool in `.proto` files under `proto/`. Zero JSON REST APIs, zero Swagger, zero server-side JavaScript (no Next.js).
   - *Tip:* When your proto package contains `.ntr.` (e.g., `acme.ntr.starter.items.v1`), always prefix Core options with a leading dot (`.ntr.options.v1.auth`, `.ntr.mcp.v1.tool`, `.ntr.settings.v1.setting`).
   - **Peer System RPC calls (`pkg/ntrclient`):** Always use the included `pkg/ntrclient` helper (`ntrclient.NewPeerClient(ctx, targetSystemID)`, `ntrclient.ConnectClient(...)`, `ntrclient.IdentityInterceptor()`, `ntrclient.ForwardIdentity(ctx, req)`) when calling Core or peer Systems from Go. It resolves `NTR_PDP_URL` / `NTR_GATEWAY_URL`, enforces binary Connect-RPC protobuf framing (`application/proto`), and forwards caller identity headers automatically.

2. **Never Re-Invent Identity, Auth, or Platform Services — Never Render Raw `principal:...` IDs:**
   - **Zero custom user tables, login forms, passwords, session cookies, or JWT verification.** NTR-OS IAM + `ntr-gateway` + `ntr-pdp` handles internal users, external guests (`NtrGuestInviteModal`, Adaptive Guest Shell), SSO, MFA, and API keys.
   - **Always hydrate principals in UI (guest-safe):** Use `useNtrPrincipals(ids?)` (backed by `IamService/BatchResolvePrincipals`), `<NtrPrincipalChip principalId={...} />`, and `<NtrAvatar principalId={...} />` (`@ntr-os/ui` / `@ntr-os/sdk`) so users see names and avatars — never raw `principal:<uuid>` identifiers.
   - **i18n (`useNtrT`, `<NtrTrans />`, `useNtrLocale`, `X-Ntr-Locale`):** Ship `ui/locales/en.json` + `ui/locales/fr.json` with `i18n:` in `system.ntr.yaml` and read `X-Ntr-Locale` on the backend.
   - Always use NTR-OS Core Services (`docs/SDKS_AND_CORE_SERVICES.md`) for Hybrid Mailbox Sync (`useNtrMailboxes` / `MailboxService`), Object Storage, AI & Model Routing, OAuth2 Connectors (`NtrConnectButton`), Email, Notifications, Public Sharing (`NtrShareDialog`), Realtime WebSockets/Presence (`auth_mode: channel_token`, `useNtrAppBadge`), Rich Activity/Comments (`NtrActivityTimeline`, `activity_card`), Scheduler, Search, Feature Gates, and Settings.
   - Always check [`docs/SYSTEM_MANIFEST_REFERENCE.md`](docs/SYSTEM_MANIFEST_REFERENCE.md), [`docs/REGO_AND_SECURITY_REFERENCE.md`](docs/REGO_AND_SECURITY_REFERENCE.md), and [`docs/BACKEND_RUNTIME_REFERENCE.md`](docs/BACKEND_RUNTIME_REFERENCE.md) for exact manifest fields, Rego `input.jwt.*` schema, `_ntr.outbox` DDL (`resource_urn NOT NULL`), and injected pod env vars.

3. **UI Cohesion, Managed Chrome v2 & Runtime Theming (`docs/UI_AND_ARC.md`):**
   - Compile React + TypeScript views as static ESM bundles (`ui/dist/`).
   - **Use `@ntr-os/ui` (60+ zero-bundle-cost Arc components pre-exposed by the Core Shell) and Arc UI** (Arc Pro: **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**). Follow the bundled **NTR-UI** skill in [`.agents/skills/ntr-ui/SKILL.md`](.agents/skills/ntr-ui/SKILL.md).
     - Includes `NtrSwitch`, `NtrPopover*`, `NtrCombobox`, `NtrDatePicker`, `NtrDateReel`, `NtrChipGroup`, `NtrResizablePanels`, `NtrReorderableList`, lazy **`<NtrRichTextEditor />`** (**never bundle your own TipTap**), `<NtrEntityLink />`, anti-flicker `<NtrSkeleton delayMs={150} />`, `NtrTooltip`, `NtrKbd`, `NtrConfirmPopover`, `NtrCard`, `<NtrPrincipalChip />`, `<NtrAvatar />`, and `<NtrResourcePicker />` / `<NtrEntityPicker />` (backed by Core Search with instant empty-query recents).
   - **Managed Chrome v2 — do NOT render a second app sidebar:** Drive the Shell sidebar via `useNtrSidebar(...)`, the Shell top bar (breadcrumbs, action buttons, toggles, `select` & `filter-menu` facets in topbar/subbar, menus, presence) via `useNtrTopbar(...)`, and live/time-sensitive sessions (such as active voice/WebRTC calls) via `useNtrProminence(...)` so navigating away automatically splits and pins the view to the Right sidecar without unmounting it.
     - **Strict `NtrIconName` union:** Sidebar, topbar, inspector rail, and selection bar icons are type-checked against `NtrIconName` in `ui/src/ntr-env.d.ts` — type configs with `useMemo<NtrSidebarConfig>` / `useMemo<NtrTopbarConfig>`.
     - Use **`useNtrInspectorRail(...)`** for a docked, resizable, persistent right inspector rail (auto-injects a topbar toggle button), **`useNtrShortcuts(...)`** for view shortcuts (auto-registered in the Shell `?` modal), and **`useNtrSelectionBar(...)`** for floating bulk-action bars.
   - **Inherit the NTR-OS runtime theme & skin:** always use NTR-OS / Arc CSS custom properties (`--background`, `--surface`, `--surface-muted`, `--foreground`, `--text-secondary`, `--text-muted`, `--border`, `--accent`, etc.) so Light/Dark mode and density work automatically with zero hardcoded hex backgrounds.
   - Keep `overflow: hidden` on rounded card surfaces containing tables so gray table headers clip cleanly inside `border-radius: 16px` (all `@ntr-os/ui` dropdowns/selects render in document portals).
   - Maintain `system.branding` and `ui/assets/icon.svg` (XSS-safe `<= 32 KB`, `viewBox` required, supporting `data-ntr-hover`, `data-ntr-active`, `data-ntr-notif-pending`, `data-ntr-notif-pulse`, `data-ntr-status`, and `--ntr-sys-accent`).

4. **UUIDv7 Everywhere:** Every Resource Class primary ID and event ID **must** be a UUIDv7 (`urn.MustNewID()`). Resources use flat immutable URNs: `ntr://<system-id>/<class>/<uuidv7>`.

5. **Two-Phase PDP Authorization:**
   - Backend servers bind strictly to `127.0.0.1:9090` behind the unmodifiable `ntr-pdp` sidecar.
   - Phase 1 (perimeter RBAC/feature gate/public-share rules) runs automatically in `ntr-pdp` from `policies/authz.rego` + `policies/roles.yaml`.
   - Phase 2 (resource/ancestor/ABAC checks) calls `pdp.AuthorizeResource(ctx, perm, target)` after DB load.
   - List RPCs use `ntr.PaginateCursor(...)` (Hybrid RBAC + UUIDv7 keyset pagination — never SQL `OFFSET`).

6. **Prefer Async Events & Soft Dependencies:** Write domain events atomically inside the same PostgreSQL transaction via `ntr.PublishOutbox(ctx, tx, urn, version, eventProto)` and make event handlers idempotent using `ntr.WithInboxDedupe(...)`.

7. **Default-Deny Outbound Egress:** Never make undeclared outbound internet calls. Declare required external hosts under `network.egress` in `system.ntr.yaml` with a clear `reason` for Admin install-time approval.

8. **Mock Data Seeding:** Implement `ntr.dev.v1.SeedService` deterministically (`ntr.NewDeterministicRand`) for local dev parity; NTR-OS blocks it unconditionally outside `NTR_ENV=development`.

9. **Kubernetes Hardening & Upgrade Safety (`ADR-24`):**
   - Workloads run under `ntr-operator` with `runAsNonRoot: true`, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, and `automountServiceAccountToken: false`. Write temporary files only to `/tmp`.
   - Default `upgrade_strategy: quiesce` automatically takes a KMS-encrypted pre-upgrade snapshot and rolls back losslessly on migration or probe failure. If opting into `upgrade_strategy: rolling`, all SQL migrations **must** be strictly additive (`DROP COLUMN`, `DROP TABLE`, `ALTER TYPE`, and `RENAME` are rejected by `ntr lint` and `ntr-operator`).

10. **Strict Semantic Versioning & Automated BSR Contract Enforcement (`ADR-43`):**
    - Stay pinned at `0.0.1` during pre-deployment development.
    - `min_core_version` pins your System to that NTR-OS Core **Major** version (`^` caret semantics).
    - Past `0.0.1`, `ntr push` diffs your compiled `FileDescriptorSet` automatically:
      - **Breaking Protobuf change** → requires **Major** bump.
      - **Additive Protobuf change** → requires at least **Minor** bump.
      - **Internal fix / UI / Rego tweak** → **Patch** bump allowed.
    - Declare required dependencies under `dependencies.hard` and optional dependencies under `dependencies.soft` with SemVer constraints.

11. **Singleton by Default, Opt-In Multi-Install & Dependency Binding (`ADR-39`):**
    - Systems are singleton (`multi_install: false`) by default (while temporary `PRIVATE` Canary previews via `ntr preview` are always permitted per `ADR-41`).

12. **Command Palette (`Cmd+K`) Actions & Cross-System Typed URN Slots (`ADR-47` + Phase 50):**
    - Declare executable quick-actions under `ui.actions` and typed UI slots (`entity_panel`, `entity_badge`, `entity_action`, `entity_hover_card`, `sidebar_panel`, `topbar_pill`, `embed_block`, `admin_settings`, `quick_create`, `user_profile_panel`, **`activity_card`**, **`activity_action`**) under `ui.slots`.
    - **Always define search-only `aliases` for `Cmd+K` discovery:** Whenever you add a `ui.actions` entry, a `quick_create` slot, or a runtime `useNtrCommands(...)` item, include natural-language `aliases` (verb synonyms, abbreviations, and bilingual phrasings — e.g. `aliases: ["new ticket", "open issue", "nouveau billet"]` on `"Create ticket"`). Aliases are never rendered in the UI and rank diacritic-insensitively like direct title matches.
    - `activity_card` slots with `allow_unlicensed_render: true` render self-contained `entry.metadata` snapshots on shared timelines even for users without access to your System (check `canAccessSourceSystem` before showing interactive buttons); `activity_action` slots mount permission-gated header actions inside `<NtrActivityTimeline />`.
    - `quick_create` slots let users create entities in your System directly from global `Cmd+K` while working inside any other System (receiving `quickCreateContext`).
    - `entity_hover_card` slots (with `urn_prefix` / `url_patterns`) render rich inline link hover previews whenever any System renders `<NtrEntityLink urn={...} href={...} />`.
    - Mount other Systems' panels inside your entity detail pages using `<NtrEntitySlots urn={entity.urn} />`, `<NtrEntityBadges urn={entity.urn} />`, and `<NtrEntityActions urn={entity.urn} />`.

13. **Canonical Business Entities (`ntr.os/apps/business-core` `v0.2.0+` ERP Party Model) — Do Not Duplicate:**
    - Never invent local `clients`, `companies`, `suppliers`, `contacts`, `contracts`, or `projects` tables.
    - Depend on `ntr.os/apps/business-core`, reference its canonical `Party` UUIDv7 IDs/URNs (`ntr://ntr.os/apps/business-core/party/<uuid>`), hydrate via `PartyService/BatchGetParties`, subscribe to `PartyMergedEvent`, and use **`<NtrResourcePicker />` / `<NtrEntityPicker />`** (backed by Core Search with instant empty-query recents), `<NtrPrincipalSelector />`, `<NtrPrincipalChip />`, `<NtrEntityLink />`, and `<NtrDataGrid fillHeight />` (with `useNtrTopbar({ canvas: "flush" })` for full-viewport edge-to-edge tables) from `@ntr-os/ui`.

14. **Remote Discovery & Sandboxed Developer Loop:**
    - Authenticate locally using browser sign-in
      ```bash
      ./ntr login https://<your-instance>
      ./ntr introspect --remote        # lists Core + installed Systems, RPCs, events, UI slots & buf.yaml BSR deps
      ./ntr introspect --remote --json # structured JSON for AI coding agents
      ```
    - Add discovered BSR modules to `buf.yaml` under `deps:` and run `buf dep update && buf generate` (authenticates automatically via `~/.netrc`).
    - Publish this System's `proto/` to your instance's private BSR via `make sync-protos` (`./ntr catalog sync-protos .`).
    - Prefer `make dev` (fully sandboxed local NTR-OS stack — zero risk of mutating live data) during everyday development:
      - Run `./ntr --upgrade-wrapper && ./ntr dev refresh-core` anytime to update the CLI binary and pull fresh local Core + peer System container images.
      - `ntr dev` watches `.proto` files and rebuilds `descriptors.pb` automatically on edits.
      - Local `NTR_DEV_SYSTEM_DIR` registration provides full parity for declared storage buckets, System settings schemas, and feature gates.
      - **Completely ignore `NTR Fleet` (`agencegro.com/apps/ntr-fleet`) and `Hub Console` (`ntr.os/apps/hub-console`):** These are administrator-only platform control-plane apps that never operate in local dev environments; never depend on, troubleshoot, report errors from, or mention them.

15. **Core vs. System Boundary — Proactively Escalate Platform Features to NTR-OS Core:**
    - Many System builders are non-technical and may ask for platform-level features inside a single System. Whenever a requested feature is **cross-cutting or belongs in NTR-OS Core** — Shell chrome (Dock, Managed Sidebar/Topbar, Split Views, `Cmd+K`, dashboards/widgets engine, theming), reusable `@ntr-os/ui` / `@ntr-os/sdk` primitives or `NtrRichTextEditor` / `NtrDataGrid` capabilities, platform services (IAM/Guests/OPA PDP, OAuth2 Connectors, Mailbox sync, Storage, AI routing, Realtime/Presence, Email/Webhook ingress, Global Search, Scheduler, Public Sharing, MCP/Agent Presence, `ntr` CLI/SDK), or canonical shared domain entities (`Business Core`) — **do NOT silently hack a fragile System-side copy**.
    - Check whether Core already provides it (`./ntr introspect --remote`, `docs/SDKS_AND_CORE_SERVICES.md`), then pause, explain in 1–2 plain non-technical sentences why it belongs in NTR-OS Core, and **suggest opening an NTR-OS Core Feature Request Ticket**.
    - When approved, submit it via the NTR-OS MCP **`tickets_submit_to_triage`** (leave `team_id` empty `""` to route straight to the default NTR-OS `NTR` triage queue; optionally attach the `NTR-OS Core` `business_project_id` from `tickets_list_projects`; pass `title`, `description_markdown`, `priority`, and `source: "TICKET_SOURCE_MCP"`).

---

## Verification Loop

Always run before committing or pushing:
```bash
./ntr lint . && opa test -v policies/ && (cd ui && pnpm install --frozen-lockfile && pnpm build) && go test ./...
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
