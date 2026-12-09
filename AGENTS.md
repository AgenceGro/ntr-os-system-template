# AGENTS.md — NTR-OS System AI Builder Guide

This repository follows the **NTR-OS v1** System contract. Read `CLAUDE.md` alongside this quick reference before writing code.

## Standard Core Services Available to Your System
Call Core Standard Services over binary Connect-RPC (never re-implement them inside your System):
- **E-mail (`ntr.core.email.v1.EmailService`)**: `SendEmail` (Resend in prod, Mailpit in dev) + subscribe to `ntr.core.email.v1.EmailReceivedEvent` for inbound replies.
- **Object Storage (`ntr.core.storage.v1.StorageService`)**: `CreateUploadUrl`, `CreateDownloadUrl`, `DeleteObject` (declare buckets in `system.ntr.yaml` under `infrastructure.object_storage.buckets`).
- **Feature Gates (`ntr.core.gates.v1.FeatureGateService`)**: annotate RPCs with `option (.ntr.options.v1.auth) = { feature_gate: "my.gate" }` for `<100ms` PDP enforcement.
- **System Settings (`ntr.core.settings.v1.SystemSettingsService`)**: define a Settings message in `proto/` using `(.ntr.settings.v1.setting)` annotations (see `settings.proto`); secrets (`secret: true`) are automatically write-only in the UI and KMS envelope-encrypted.
- **Notifications & Chrome (`ntr.core.notifications.v1.NotificationService`)**: `SendNotification`, `SetBadgeCount`, `PublishBanner`.
- **Global Search (`ntr.core.search.v1.SearchService`)**: publish `SearchDocumentUpsertedEvent` / `SearchDocumentDeletedEvent` via `_ntr.outbox` to appear in `Cmd+K` (automatically OPA permission-filtered).
- **Audit (`ntr.core.audit.v1.AuditService`)**: automatic via `ntr-pdp` sidecar on every RPC.

## Integrating with Business Core (`ntr.os/apps/business-core`) — HARD RULE
**NEVER create your own `clients`, `companies`, `organizations`, `suppliers`, `contacts`, `people`, `contracts`, or `projects` tables inside a new System.**

Instead, depend on `ntr.os/apps/business-core`:
1. Declare the dependency in `system.ntr.yaml`:
   ```yaml
   dependencies:
     hard:
       - system: ntr.os/apps/business-core
         version: "^0.1.0"
         reason: Canonical Organizations, People, Client/Supplier accounts, Contracts, and Projects
   ```
2. Store only canonical UUIDv7 IDs (`organization_id`, `person_id`, `contract_id`, `project_id`) or URNs (`ntr://ntr.os/apps/business-core/organization/<id>`) in your PostgreSQL tables.
3. Hydrate display names via `BatchGetOrganizations` / `BatchGetPeople` / `BatchGetProjects` (never N+1 queries) and subscribe to `ntr.business.v1.OrganizationMergedEvent` / `PersonMergedEvent` to re-key merged records.
4. In your React UI, use Core's **`<NtrEntityPicker />`** from `@ntr-os/ui` (`systemIds={["ntr.os/apps/business-core"]}`, `entityTypes={["organization"]}`), **`<NtrPrincipalSelector />`** for users, and **`<NtrDataGrid />`** (Arc Pro server-virtualized editable grid with `dataSource.getRows` + `dataSource.updateRows` + `onRowOpen`) for any collection that can grow past a few hundred rows — never load unbounded lists into a raw HTML `<table>`!
5. Surface your System's data directly inside Business Core entity pages by declaring an `entity_panel` or `entity_badge` UI Slot targeting `ntr://ntr.os/apps/business-core/organization/*` (or `person/*`, `project/*`, `contract/*`).

## Closed Verification Loop
```bash
ntr introspect .
ntr lint .
opa test -v policies/
```
