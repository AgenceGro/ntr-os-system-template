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

## Verification Loop
Always run before pushing:
```bash
ntr lint && opa test -v policies/
```
