# CLAUDE.md — NTR-OS System Authoring Rules

This repository is an **NTR-OS System** built to plug dynamically into an **NTR-OS** instance. Read [`AGENTS.md`](AGENTS.md) and [`docs/`](docs/) alongside these non-negotiable platform invariants before writing code.

---

## 0. FIRST-SESSION ONBOARDING & Platform Context (READ FIRST)

- **ASK TO LOG INTO NTR-OS IMMEDIATELY:** At the start of a new project or session, check `./ntr catalog list` (the repo includes zero-install `./ntr` and `.\ntr.ps1` wrappers that auto-download the verified CLI binary if needed). If the developer is not logged in yet, **immediately ask for their NTR-OS instance URL and a read-only Developer API Key (`ntr_dev_...` from Administration → IAM and API keys)**, run `./ntr login <url> --api-key <key>`, and run `./ntr introspect --remote --json` before writing code. See [`.agents/skills/ntr-onboarding/SKILL.md`](.agents/skills/ntr-onboarding/SKILL.md).
- **Syncing from Template:** When asked to pull updates from the NTR-OS template, follow [`.agents/skills/ntr-sync-template/SKILL.md`](.agents/skills/ntr-sync-template/SKILL.md) (`./scripts/sync-template.sh`).
- **NTR-OS** is an enterprise application operating system. Systems are **NOT** standalone SaaS apps.
- **HOSTED ONLY IN NTR-OS:** Never add Vercel, Railway, Netlify, Render, Fly.io, Next.js, Remix, Express, Supabase, Firebase, or any external web/database/auth hosting. Your System compiles into a single hardened distroless container (Go Connect-RPC server on `127.0.0.1:9090` + embedded static React ESM UI in `ui/dist/`) orchestrated by `ntr-operator` inside NTR-OS.
- **Recommended Stack:** React + TypeScript static ESM UI with **Arc UI** (`@ntr-os/ui` + Arc library; Arc Pro available at **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**) and Go Connect-RPC backend with PostgreSQL + OPA Rego v1.
- **Bundled NTR-OS Skills:** Always read and apply [`.agents/skills/ntr-arc-ui/SKILL.md`](.agents/skills/ntr-arc-ui/SKILL.md) before creating or revising UI (and use Arc's free public skill `https://uiarc.dev/r/skills/arc/SKILL.md` or Arc MCP `https://uiarc.dev/api/mcp` when extending beyond `@ntr-os/ui`).

---

## Hard Architectural Rules

1. **Protobuf & Binary Connect-RPC Only:** Define every API, Resource Class, Event, Settings schema, and MCP tool in `.proto` files under `proto/`. Zero JSON REST APIs, zero Swagger, zero server-side JavaScript (no Next.js).
   - *Tip:* When your proto package contains `.ntr.` (e.g., `acme.ntr.starter.items.v1`), always prefix Core options with a leading dot (`.ntr.options.v1.auth`, `.ntr.mcp.v1.tool`, `.ntr.settings.v1.setting`).

2. **Never Re-Invent Identity, Auth, or Platform Services:**
   - **Zero custom user tables, login forms, passwords, session cookies, or JWT verification.** NTR-OS IAM + `ntr-gateway` + `ntr-pdp` handles internal users, external guests (`NtrGuestInviteModal`), SSO, MFA, and API keys.
   - Always use NTR-OS Core Services (`docs/SDKS_AND_CORE_SERVICES.md`) for Object Storage, AI & Model Routing, OAuth2 Connectors (`NtrConnectButton`), Email, Notifications, Public Sharing (`NtrShareDialog`), Realtime WebSockets/Presence, Activity/Comments, Scheduler, Search, Feature Gates, and Settings.

3. **UI Cohesion, Chrome Ownership & Runtime Theming (`docs/UI_AND_ARC.md`):**
   - Compile React + TypeScript views as static ESM bundles (`ui/dist/`).
   - **Use `@ntr-os/ui` (45+ Arc components pre-exposed by the Core Shell) and Arc UI** (Arc Pro: **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**). Follow the bundled skill in [`.agents/skills/ntr-arc-ui/SKILL.md`](.agents/skills/ntr-arc-ui/SKILL.md).
   - **Do NOT render a second app sidebar** unless content-contextual; drive the Shell sidebar via `useNtrSidebar(...)` and the Shell top bar (breadcrumbs, action buttons, toggles, menus, presence) via `useNtrTopbar(...)`.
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

12. **Command Palette (`Cmd+K`) Actions & Cross-System Typed URN Slots (`ADR-47`):**
    - Declare executable quick-actions under `ui.actions` and typed UI slots (`entity_panel`, `entity_badge`, `overview_widget`, `sidebar_panel`, `embed_block`, `admin_settings`) under `ui.slots`.
    - Mount other Systems' panels inside your entity detail pages using `<NtrEntitySlots urn={entity.urn} />` and `<NtrEntityBadges urn={entity.urn} />`.

13. **Canonical Business Entities (`ntr.os/apps/business-core`) — Do Not Duplicate:**
    - Never invent local `clients`, `companies`, `suppliers`, `contacts`, `contracts`, or `projects` tables.
    - Depend on `ntr.os/apps/business-core`, reference its canonical UUIDv7 IDs/URNs, subscribe to `OrganizationMergedEvent` / `PersonMergedEvent`, and use `<NtrEntityPicker />`, `<NtrPrincipalSelector />`, and `<NtrDataGrid fillHeight />` (with `useNtrTopbar({ canvas: "flush" })` for full-viewport edge-to-edge tables) from `@ntr-os/ui`.

14. **Remote Discovery & Sandboxed Developer Loop:**
    - Authenticate with a read-only Developer API Key (`ntr_dev_...`) minted in `/admin/iam`:
      ```bash
      ntr login https://<your-instance> --api-key ntr_dev_...
      ntr introspect --remote        # lists Core + installed Systems, RPCs, events, UI slots & buf.yaml BSR deps
      ntr introspect --remote --json # structured JSON for AI coding agents
      ```
    - Add discovered BSR modules to `buf.yaml` under `deps:` and run `buf dep update && buf generate` (authenticates automatically via `~/.netrc`).
    - Publish this System's `proto/` to your instance's private BSR via `make sync-protos` (`ntr catalog sync-protos .`).
    - Prefer `make dev` (fully sandboxed local NTR-OS stack — zero risk of mutating live data) during everyday development.

---

## Verification Loop

Always run before committing or pushing:
```bash
./ntr lint . && opa test -v policies/ && go test ./... && (cd ui && pnpm build)
```
