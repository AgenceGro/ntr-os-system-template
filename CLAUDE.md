# CLAUDE.md — NTR-OS System Authoring Rules

This repository is an **NTR-OS System** built to plug dynamically into an NTR-OS instance. Follow these non-negotiable platform invariants when modifying or extending this System:

## Hard Architectural Rules
1. **Protobuf & Binary Connect-RPC Only:** Define every API, Resource Class, Event, and MCP tool in `.proto` files under `proto/`. Zero JSON REST APIs, zero Swagger, zero server-side JavaScript (no Next.js).
   - *Tip:* When your proto package contains `.ntr.` (e.g., `acme.ntr.starter.items.v1`), always prefix Core options with a leading dot (`.ntr.options.v1.auth`, `.ntr.mcp.v1.tool`).
2. **UUIDv7 Everywhere:** Every Resource Class primary ID and event ID **must** be a UUIDv7 (`urn.MustNewID()`). Resources use flat immutable URNs: `ntr://<system-id>/<class>/<uuidv7>`.
3. **Two-Phase PDP Authorization:**
   - System backend servers bind strictly to `127.0.0.1:9090` behind the unmodifiable `ntr-pdp` sidecar.
   - Phase 1 (perimeter) runs automatically in `ntr-pdp`.
   - Phase 2 (resource/ancestor/ABAC checks) calls `pdp.AuthorizeResource(ctx, perm, target)` after DB load.
   - List RPCs use `ntr.PaginateCursor(...)` (Hybrid RBAC + UUIDv7 keyset pagination — never SQL `OFFSET`).
4. **Prefer Async Events & Soft Dependencies:** Write domain events atomically inside the same PostgreSQL transaction via `ntr.PublishOutbox(ctx, tx, urn, version, eventProto)` and make event handlers idempotent using `ntr.WithInboxDedupe(...)`.
5. **Default-Deny Outbound Egress:** Never make undeclared outbound internet calls. Declare required external hosts under `network.egress` in `system.ntr.yaml` with a clear `reason` for Admin install-time approval.
6. **UI & Visual Identity:**
   - Compile React + TypeScript views as static ESM bundles (`ui/dist/`).
   - Use **Arc UI** (Free components for third-party/external Systems; Arc UI Pro for Agence Gro first-party Systems) and `@ntr-os/ui` / `@ntr-os/sdk`.
   - Always maintain `system.branding` and `ui/assets/icon.svg` (XSS-safe `<= 32 KB`, `viewBox` required, targeting `data-ntr-hover`, `data-ntr-active`, `data-ntr-notif-pending`, `data-ntr-notif-pulse`, `data-ntr-status`, and `--ntr-sys-accent`).
7. **Mock Data Seeding:** Implement `ntr.dev.v1.SeedService` deterministically (`ntr.NewDeterministicRand`) for local dev parity; NTR-OS blocks it unconditionally outside `NTR_ENV=development`.
8. **Kubernetes Hardening & Upgrade Safety (`ADR-24`):**
   - Workloads run under `ntr-operator` with `runAsNonRoot: true`, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, and `automountServiceAccountToken: false`. Write temporary files only to `/tmp`.
   - Default `upgrade_strategy: quiesce` automatically takes a KMS-encrypted pre-upgrade snapshot and rolls back losslessly on migration or probe failure. If opting into `upgrade_strategy: rolling`, all SQL migrations **must** be strictly additive (`DROP COLUMN`, `DROP TABLE`, `ALTER TYPE`, and `RENAME` are rejected by `ntr lint` and `ntr-operator`).
9. **Strict Semantic Versioning & Automated BSR Contract Enforcement (`ADR-43`):**
   - Both NTR-OS Core and Systems strictly follow `<major>.<minor>.<patch>` SemVer. While still pre-deployment in development, stay pinned at `0.0.1`.
   - **Core Major Targeting (`min_core_version`):** `min_core_version` pins your System to that exact NTR-OS Core **Major** version (`^` caret semantics: `instance >= min` AND `major(instance) == major(min)`). A System targeting `2.3.0` runs on `2.3.x` / `2.4.x` and is automatically incompatible with `3.0.0` until you ship a release targeting `3.x.x`.
   - **Hard BSR Auto-SemVer Guard on `ntr push`:** For releases past `0.0.1`, NTR-OS diffs your compiled `FileDescriptorSet` against your previous release automatically:
     - **Breaking Protobuf change** (removed/renumbered field, changed type, deleted RPC) → **REJECTED unless `major` is bumped.**
     - **Additive Protobuf change** (new RPC, message, field, or enum value) → **REJECTED unless `minor` (or `major`) is bumped.**
     - **No contract change** (bug fixes, internal refactors, UI/Rego tweaks) → **`patch` bump allowed.**
   - **System-to-System Pinning:** Declare required dependencies under `dependencies.hard` and optional dependencies under `dependencies.soft` with SemVer constraints (e.g., `^1.2.0`). NTR-OS blocks breaking upstream upgrades that violate active `hard` dependents.
10. **Singleton by Default, Opt-In Multi-Install & Dependency Binding (`ADR-39`):**
    - Systems are **singleton by default** (`multi_install: false`) — one GA installation per NTR-OS Instance (while temporary `PRIVATE` Canary previews are always permitted for safe production testing per `ADR-41`).
    - Set `multi_install: true` under `system:` in `system.ntr.yaml` **only** if your System is explicitly designed to run multiple isolated GA copies side by side. When another System depends on a multi-installed System with 2+ GA copies, Admins wire them explicitly via Install-Time **Dependency Binding** (`dependency_bindings`).
11. **Command Palette (`Cmd+K`) Actions & Cross-System Typed URN Slots (`ADR-47`):**
    - Declare executable quick-actions under `ui.actions` in `system.ntr.yaml` (`text`, `number`, `select`, `boolean`, `entity_urn`, `date` inputs). The Shell automatically hides unauthorized or gated actions and executes RPCs using binary Protobuf through `ntr-gateway` → `ntr-pdp` (zero security bypass).
    - Declare typed UI slots under `ui.slots` (`entity_panel`, `entity_badge`, `overview_widget`, `topbar_pill`) with URN glob patterns (`ntr://<system>/<class>/*`) and export matching React components accepting `NtrSlotComponentProps`.
    - Mount other Systems' contextual panels inside your entity detail pages using `<NtrEntitySlots urn={entity.urn} />` and `<NtrEntityBadges urn={entity.urn} />` from `@ntr-os/ui` (isolated per-slot ErrorBoundaries are enforced automatically by the Core Shell).
12. **Canonical Business Entities (`ntr.os/apps/business-core`) — Do Not Duplicate:**
    - Never invent local `clients`, `companies`, `suppliers`, `contacts`, `contracts`, or `projects` tables in a downstream System.
    - Depend on `ntr.os/apps/business-core`, reference its canonical UUIDv7 IDs/URNs (`ntr://ntr.os/apps/business-core/{organization,person,contract,project}/<id>`), subscribe to `OrganizationMergedEvent` / `PersonMergedEvent` to handle duplicate merges, and use `<NtrEntityPicker />`, `<NtrPrincipalSelector />`, and `<NtrDataGrid />` (for server-virtualized editable tables over large datasets) from `@ntr-os/ui`.
    - Prefer attaching your System's domain UI onto Business Core detail pages via `entity_panel` / `entity_badge` slots (`target_urn_pattern: ntr://ntr.os/apps/business-core/organization/*`) rather than rebuilding client profile screens.
13. **Managed Topbar, Dynamic Breadcrumbs & Full-Viewport Tables (`Phase 30`):**
    - Use `useNtrTopbar({ breadcrumbs, items, canvas })` from `@ntr-os/sdk` so your System renders dynamic breadcrumbs, primary action buttons, toggles, segmented controls, and overflow menus natively in the Core Shell topbar.
    - For dense table-first views, pass `canvas: "flush"` to `useNtrTopbar` and `fillHeight` to `<NtrDataGrid />` so the table fills 100% of the viewport height edge-to-edge.
14. **Remote Instance Discovery & Live Developer Loop (`Phase 31`):**
    - Authenticate with a Developer API Key (`ntr_dev_...`) minted in `/admin/iam`:
      ```bash
      ntr login https://<your-instance> --api-key ntr_dev_...
      ntr introspect --remote              # lists Core + installed Systems, RPCs, events, UI slots & buf.yaml BSR deps
      ntr introspect --remote --json       # structured JSON for AI coding agents
      ```
    - Add the discovered BSR modules (e.g. `<instance>/ntr/core` and `<instance>/ntr/business-core`) to `buf.yaml` under `deps:` and run `buf dep update && buf generate` (authenticates automatically via `~/.netrc`).
    - Run `make dev-remote` (`ntr dev up --remote .`) alongside `make dev-backend` and `make dev-ui` to test your System live on `http://localhost:8080` against the remote instance's Core SDK and installed Business Core data.

## Verification Loop
Always run before pushing:
```bash
ntr lint && opa test -v policies/
```
