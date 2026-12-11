# NTR-OS SDKs & Core Services Reference

**Rule #1 of NTR-OS development: never re-invent what NTR-OS Core already provides.**

Every System has immediate access to NTR-OS's frontend React SDK (`@ntr-os/sdk`), Arc UI component bridge (`@ntr-os/ui`), and backend binary Connect-RPC Core Services.

---

## 1. Identity, Principals & External Guests (NEVER Re-Invent Auth!)

> **HARD RULE:** Never build login pages, signup screens, password forms, password hashing, JWT signing, or local `users` tables. NTR-OS IAM owns all authentication, SSO, MFA, sessions, API keys, internal members, and external guests.

### Frontend (`@ntr-os/sdk` & `@ntr-os/ui`)
- **Current User:**
  ```tsx
  import { useNtrHost } from "@ntr-os/sdk";

  const { principal, transport, theme, navigate, gates } = useNtrHost();
  // principal = { id, displayName, email, type?: "INTERNAL" | "EXTERNAL" }
  ```
- **User Picker:** `<NtrPrincipalSelector />` from `@ntr-os/ui` — searchable workspace member picker backed by Core Directory.
- **Invite External Collaborators / Clients:** `<NtrGuestInviteModal />` from `@ntr-os/sdk` — invites external users (e.g., clients into a specific Slack channel, portal, or document) strictly scoped to your System and resource; external guests can **never** see other Systems or Administration routes.

### Backend (Go + Protobuf)
- Read verified identity injected by `ntr-pdp`:
  - `X-Ntr-Sub` (canonical principal subject)
  - `X-Ntr-Principal-Email`
  - `X-Ntr-Principal-Type` (`INTERNAL` or `EXTERNAL`)
  - `X-Ntr-Permissions` (resolved permission list)
- Look up workspace users & groups via `ntr.core.iam.v1.DirectoryService` / `IamService`.
- Declare System roles & permissions in `policies/roles.yaml`, access defaults in `system.ntr.yaml` (`access_defaults`), and ABAC/RBAC rules in `policies/authz.rego`.

---

## 2. Shell Chrome: Sidebar, Top Bar, Breadcrumbs & `Cmd+K`

> **HARD RULE:** Do **not** render a second application sidebar inside your System unless strictly content-contextual. The NTR-OS Core Shell owns the far-left Systems Dock, the collapsible Managed Main Menu sidebar, and the Top Bar.

### Managed Main Menu Sidebar (`useNtrSidebar`)
```tsx
import { useMemo } from "react";
import { useNtrSidebar } from "@ntr-os/sdk";

const sidebar = useMemo(
  () => ({
    headerAction: { label: "New item", shortcut: "N", onClick: () => openCreate() },
    sections: [
      {
        id: "main",
        title: "Workspace",
        collapsible: true,
        onAdd: () => openCreate(),
        addLabel: "Create item",
        items: [
          { id: "all", kind: "link" as const, label: "All items", path: "/starter", icon: "home", badge: count },
          { id: "archive", kind: "link" as const, label: "Archived", path: "/starter/archive", icon: "folder" },
        ],
      },
    ],
    footerStatus: { label: "Synced", tone: "success" as const },
  }),
  [count],
);

useNtrSidebar(sidebar);
```
Supported item features: flat links (`kind: "link"`), nested expandable trees (`kind: "tree"`, `children`), dividers (`kind: "divider"`), inline row context menus (`actions`), badges, dot colors, and section `+` add triggers.

### Managed Top Bar: Breadcrumbs, Actions, Toggles & Menus (`useNtrTopbar`)
Let the NTR-OS Shell render your page breadcrumbs and toolbar controls cleanly in the Shell Top Bar:
```tsx
import { useMemo } from "react";
import { useNtrTopbar } from "@ntr-os/sdk";

useNtrTopbar(
  useMemo(
    () => ({
      breadcrumbs: [
        { label: "Starter", path: "/starter" },
        { label: currentItem?.title ?? "All items" },
      ],
      canvas: "standard", // or "flush" for edge-to-edge tables/canvases
      items: [
        { id: "presence", kind: "presence", members: activeMembers },
        { id: "fullwidth", kind: "toggle", label: "Full width", pressed: fullWidth, onChange: setFullWidth },
        {
          id: "actions-group",
          kind: "group",
          items: [
            { id: "refresh", kind: "button", label: "Refresh", icon: "refresh", onClick: reload },
            { id: "create", kind: "button", label: "New item", tone: "primary", onClick: openCreate },
          ],
        },
        {
          id: "more",
          kind: "menu",
          label: "Options",
          items: [
            { id: "export", kind: "button", label: "Export CSV", onClick: exportCsv },
            { id: "delete", kind: "button", label: "Delete", tone: "danger", separatorBefore: true, onClick: remove },
          ],
        },
      ],
    }),
    [currentItem, activeMembers, fullWidth, reload],
  ),
);
```

### Other Shell Chrome Hooks (`@ntr-os/sdk`)
- `useNtrToast()` — `toast.success(title, desc)`, `toast.error(title, desc)`, `toast.show({ title, tone })`.
- `useNtrConfirm()` — `await confirm({ title, description, tone: "danger", confirmLabel: "Delete" })`.
- `useNtrCommands([...])` — register contextual `Cmd+K` commands dynamically.
- `useNtrInspector()` — open/close the Shell's right-side contextual inspector drawer.
- `useNtrBanners()` — publish non-blocking workspace banners.
- `useNtrBackgroundTasks()` — report long-running background task progress in the Shell chrome.
- `useNtrUnsavedChanges(isDirty)` — prompt before navigating away or hot-swapping during upgrades.
- `useNtrTheme()` / `useNtrPreferences()` — read current `"light" | "dark"` theme and `"comfortable" | "compact"` density.

---

## 3. Canonical Business Entities (`ntr.os/apps/business-core`)

**NEVER** create your own `clients`, `companies`, `organizations`, `suppliers`, `contacts`, `people`, `contracts`, or `projects` tables.

1. Declare `ntr.os/apps/business-core` under `dependencies.hard` (or `dependencies.soft`) in `system.ntr.yaml`.
2. Store only canonical UUIDv7 IDs or URNs (`ntr://ntr.os/apps/business-core/organization/<id>`).
3. Hydrate names in batches via `BatchGetOrganizations` / `BatchGetPeople` / `BatchGetProjects` and subscribe to `OrganizationMergedEvent` / `PersonMergedEvent`.
4. Use **`<NtrEntityPicker />`** (`@ntr-os/ui`) in forms and **`<NtrDataGrid />`** (`@ntr-os/ui`) for large server-virtualized editable tables.
5. Embed your System's panels on Business Core detail screens via `ui.slots` (`placement: entity_panel`, `target_urn_pattern: "ntr://ntr.os/apps/business-core/organization/*"`).

---

## 4. Cross-System Slots, Embed Blocks & Global Search (`Cmd+K`)

### UI Slots (`ui.slots` in `system.ntr.yaml`)
Export named React components from `ui/src/index.tsx` accepting `NtrSlotComponentProps`:
- `entity_panel` — contextual card mounted on another System's entity page via `<NtrEntitySlots urn={entity.urn} />`.
- `entity_badge` — compact pill mounted via `<NtrEntityBadges urn={entity.urn} />`.
- `overview_widget` — dashboard card shown on the NTR-OS Home overview screen.
- `sidebar_panel` — contextual sidebar widget.
- `embed_block` — interactive block embeddable inside **Notes** slash-command menus (`/business-core`, etc.) via `<NtrEmbedBlockHost />` and `useNtrBlockExtensions()`.
- `admin_settings` — custom settings UI rendered directly inside **Administration → Installed Systems → Your System**.

### Global Search (`ntr.core.search.v1.SearchService`)
Publish `SearchDocumentUpsertedEvent` / `SearchDocumentDeletedEvent` via `_ntr.outbox` with each record's URN, title, body snippet, and ACL metadata. Records automatically appear in `Cmd+K` with real-time OPA permission filtering.

### Executable `Cmd+K` Actions (`ui.actions` in `system.ntr.yaml`)
Declare parameterized quick-actions (`text`, `number`, `select`, `boolean`, `entity_urn`, `date`) that execute binary Connect-RPC methods directly from `Cmd+K` with full PDP permission enforcement.

---

## 5. Realtime WebSockets & Live Presence

Declare channels under `realtime.channels` in `system.ntr.yaml` (with `required_permission`, `presence`, and `history_size`):
- **Backend:** Publish live updates via `ntr.core.realtime.v1.RealtimeService/Publish` (e.g., when a record changes or a user is granted access so sidebars/lists update live without page refreshes).
- **Frontend:**
  ```tsx
  import { useNtrChannel, useNtrPresence } from "@ntr-os/sdk";

  useNtrChannel(`items:${workspaceId}`, (msg) => {
    reloadItems();
  });
  const viewers = useNtrPresence(`item:${itemId}`);
  ```

---

## 6. Object Storage & Pluggable Storage Providers

- **Standard Storage (`ntr.core.storage.v1.StorageService`):**
  - Declare buckets in `system.ntr.yaml` under `infrastructure.object_storage.buckets`.
  - Call `CreateUploadUrl`, `CreateDownloadUrl`, and `DeleteObject` (Core handles presigned URLs, quota metering, and virus/content-type checks).
  - In React UI, use **`<NtrFilePicker />`** (`@ntr-os/sdk`) and **`<NtrFilePreview />`** (`@ntr-os/ui`) for inline/fullscreen document, image, PDF, and media previews.
- **Custom Storage Providers (`ntr.core.storage.v1.StorageProviderService`):**
  - Systems can register as pluggable storage providers (e.g., a Google Drive or SharePoint System exposing external drives natively inside NTR-OS Storage & `NtrFilePicker`).
- **Custom Storage Processors (`ntr.ext.storage.v1`):**
  - Plug in thumbnailers, OCR, transcription, or indexing pipelines for uploaded files.

---

## 7. AI & Models + Knowledge / RAG (`ntr.core.ai.v1`)

**Never store OpenAI, Anthropic, or Gemini API keys inside your System.**
- Call **`ntr.core.ai.v1.AiService`** (`Complete`, `StreamComplete`, `Embed`) using logical model profiles configured centrally by the Instance Admin under **Administration → AI & models** (with centralized billing, rate limits, fallback routing, and audit logging).
- Publish **`ntr.core.events.v1.KnowledgeDocumentIndexedEvent`** via `_ntr.outbox` to feed structured text (emails, transcripts, notes, tickets, docs) into the organization's AI Brain / RAG index automatically.

---

## 8. External Connectors — User-Scoped & System-Scoped OAuth2 (`ntr.core.connectors.v1`)

**Never implement OAuth2 flows or store third-party refresh tokens in your System's database.**
- Declare external connectors (Google, Slack, QuickBooks, Plaid, Meta, LinkedIn, etc.) and let NTR-OS Core's **Connectors Vault** handle PKCE OAuth2 handshakes, KMS-encrypted token storage, and automatic refresh.
- Supports **two scopes**:
  - `scope="user"` — per-user personal OAuth connection (e.g., each user's Gmail or Google Calendar).
  - `scope="system"` — single workspace-wide OAuth connection shared by the System regardless of which Admin connected it (e.g., one company QuickBooks Online or Slack bot connection).
- In React UI, drop in **`<NtrConnectButton provider="quickbooks" scope="system" />`** from `@ntr-os/sdk`.
- In Go backend, fetch fresh access tokens on demand via `ntr.core.connectors.v1.ConnectorService/GetAccessToken`.

---

## 9. Hardened Public Sharing & External Portals (`ntr.core.sharing.v1`)

Need to share a page, report, invoice, or document publicly via URL (optionally password-protected or expiring)?
- Use **`ntr.core.sharing.v1.SharingService`** on the backend and drop **`<NtrShareDialog resourceUrn={item.urn} />`** (`@ntr-os/sdk`) into your UI.
- Mark read-only public RPCs with `allow_public_share` in `policies/authz.rego`.
- NTR-OS enforces strict zero-trust boundaries: public share links are read-only, rate-limited, listed centrally in **Administration → Public sharing**, and **never** expose nested data owned by other Systems unless explicitly authorized.

---

## 10. Email (Outbound & Inbound), Notifications, Activity & Scheduler

- **Outbound & Inbound Email (`ntr.core.email.v1.EmailService` & `InboundEmailService`):**
  - Send transactional emails via `SendEmail` (Resend in production, local Mailpit in `make dev`).
  - Receive inbound emails & threaded replies by subscribing to `ntr.core.email.v1.EmailReceivedEvent`.
- **Notifications & Custom Dispatchers (`ntr.core.notifications.v1.NotificationService` & `ntr.ext.notifications.v1`):**
  - Call `SendNotification`, `SetBadgeCount` (drives your Systems Dock icon badge & animations!), and `PublishBanner`.
  - Systems can also implement custom notification channels (SMS, Slack, Push) via `ntr.ext.notifications.v1`.
- **Comments & Activity Feeds (`ntr.core.activity.v1.ActivityService`):**
  - Drop in **`<NtrCommentComposer resourceUrn={item.urn} />`** and **`<NtrActivityTimeline resourceUrn={item.urn} />`** from `@ntr-os/sdk`.
- **Scheduled / Recurring Jobs (`ntr.core.scheduler.v1.SchedulerService`):**
  - Register durable cron or one-shot jobs executed reliably by NTR-OS Core (no fragile in-pod goroutine timers that duplicate across replicas).

---

## 11. System Settings, Feature Gates, Webhooks, Audit & MCP

- **System Settings (`ntr.core.settings.v1.SystemSettingsService`):**
  - Annotate a Protobuf Settings message with `(.ntr.settings.v1.setting)`. NTR-OS renders the settings form automatically under **Administration → Installed Systems → Your System**, and `secret: true` fields are KMS envelope-encrypted and write-only.
  - Need custom controls beyond generated fields? Declare an `admin_settings` UI slot in `system.ntr.yaml`.
- **Feature Gates (`ntr.core.gates.v1.FeatureGateService`):**
  - Gate RPCs via `option (.ntr.options.v1.auth) = { feature_gate: "my.feature" }` (`<100ms` PDP enforcement) and gate UI via `useNtrFeatureGate("my.feature")`.
- **Inbound Webhooks (`webhooks.inbound` in `system.ntr.yaml`):**
  - Declare public webhook paths with `signature_mode: raw_body` mediated safely into your binary RPC handler.
- **Audit Logs (`ntr.core.audit.v1`):**
  - Automatic via `ntr-pdp` on every RPC — zero boilerplate.
- **MCP AI Tools (`(.ntr.mcp.v1.tool)`):**
  - Annotate any Protobuf RPC with `(.ntr.mcp.v1.tool)` to expose it automatically through NTR-OS's permission-enforced MCP server (`ntr-mcp`) for AI assistants!
