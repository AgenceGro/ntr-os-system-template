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

## Closed Verification Loop
```bash
ntr introspect .
ntr lint .
opa test -v policies/
```
