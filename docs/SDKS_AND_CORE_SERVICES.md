# NTR-OS SDKs & Core Services Reference

**Rule #1 of NTR-OS development: never re-invent what NTR-OS Core already provides.**

Every System has immediate access to NTR-OS's frontend React SDK (`@ntr-os/sdk`), Arc UI component bridge (`@ntr-os/ui`), and backend binary Connect-RPC Core Services.

> **Companion Reference Handbooks:**
> - [`docs/SYSTEM_MANIFEST_REFERENCE.md`](SYSTEM_MANIFEST_REFERENCE.md) — every `system.ntr.yaml` section, enum value, and `ntr lint` rule.
> - [`docs/REGO_AND_SECURITY_REFERENCE.md`](REGO_AND_SECURITY_REFERENCE.md) — exact OPA Rego `input.jwt` / `input.rpc` / `input.resource` schema, `policies/roles.yaml`, Headless UI access, and External Guest isolation.
> - [`docs/BACKEND_RUNTIME_REFERENCE.md`](BACKEND_RUNTIME_REFERENCE.md) — exact `_ntr.outbox` / `_ntr.inbox_dedupe` DDL, injected pod env vars, binary Connect-RPC headers, and live BSR contract discovery.

---

## 1. Identity, Principals & External Guests (NEVER Re-Invent Auth!)

> **HARD RULE:** Never build login pages, signup screens, password forms, password hashing, JWT signing, or local `users` tables. NTR-OS IAM owns all authentication, SSO, MFA, sessions, API keys, internal members, and external guests.

### Frontend (`@ntr-os/sdk` & `@ntr-os/ui`)
- **Current User:**
  ```tsx
  import { useNtrHost } from "@ntr-os/sdk";

  const { principal, principalType, transport, theme, navigate, featureGates } = useNtrHost();
  // principal = { id, displayName, email, type?: "INTERNAL" | "EXTERNAL", avatarUrl? }
  ```
- **Guest-Safe Principal Hydration (`useNtrPrincipals`, `<NtrPrincipalChip />`, `<NtrAvatar />`):**
  - Never display raw `principal:<uuid>` IDs in tables, cards, or activity rows.
  - `useNtrPrincipals(ids?)` (Phase 51) calls `IamService/BatchResolvePrincipals` (`allow_external: true`, returning `{ id, display_name, avatar_url, type, status }` without leaking internal emails), so External Guests and non-admin internal users never hit `403`.
  - Render `<NtrPrincipalChip principalId={sub} />` and `<NtrAvatar principalId={sub} />` directly (clicking opens the Shell User Profile Drawer; pass `interactive={false}` to opt out).
- **User Picker:** `<NtrPrincipalSelector />` from `@ntr-os/ui` — searchable workspace member picker backed by Core Directory.
- **Invite External Collaborators / Clients (`<NtrGuestInviteModal />`):**
  - Drop in `<NtrGuestInviteModal open={open} onOpenChange={setOpen} systemId="..." resourceUrn={urn} />` from `@ntr-os/sdk`.
  - Calls `PortalsService/InviteExternalGuest`, enforces the workspace's `max_external_seats` quota (reusing existing guest principals consumes zero extra seats), supports delegatable `core.portals.guests.invite` for non-admin channel/project owners (strictly bounded to `ui.portal.allow_external_principals: true` Systems), sends localized (`X-Ntr-Locale`) magic-link emails, and emits `ntr.core.portals.guest_invited` on `NTR_EVENTS`.
  - **Adaptive Guest Shell:** External guests see zero Admin/Marketplace/Updates/Global Search chrome. When a guest has UI access to only 1 System, Core Shell auto-hides the far-left Systems Dock so your System behaves like a clean Client Portal.

### Backend (Go + Protobuf)
- Read verified identity injected by `ntr-pdp` (client-supplied `X-Ntr-*` headers are stripped at the perimeter):
  - `X-Ntr-Sub` (canonical principal subject)
  - `X-Ntr-Ptype` (`INTERNAL`, `EXTERNAL`, `SERVICE_ACCOUNT`, or `PUBLIC_SHARE`)
  - `X-Ntr-Act` (optional RFC 8693 On-Behalf-Of actor)
  - `X-Ntr-Internal-Jwt` (verified Ed25519 JWT for Phase 2 `PdpService` & peer RPC forwarding)
  - `X-Ntr-Permissions` (resolved comma-separated permissions for this System)
  - `X-Ntr-Locale` (sanitized BCP-47 locale tag, e.g. `en`, `fr-CA`)
- Declare System roles & permissions in `policies/roles.yaml`, advisory access defaults in `system.ntr.yaml` (`access_defaults`), optional Headless UI gate (`ui.ui_required_permission`), and custom ABAC rules in `policies/authz.rego`. See [`docs/REGO_AND_SECURITY_REFERENCE.md`](REGO_AND_SECURITY_REFERENCE.md).

---

## 2. Internationalization (i18n) SDK (Phase 48)

Every NTR-OS workspace supports per-user & workspace-default locales (`en` and `fr-CA` / `fr` shipped out of the box in Core Shell) and zero-boilerplate localization for third-party Systems.

### Locale Resolution Chain
1. Explicit `X-Ntr-Locale` header / user preference (`core_user_preferences.locale`; `"auto"` inherits workspace default)
2. Workspace default (`core_instance_settings.default_locale`)
3. System manifest default (`i18n.default_locale` in `system.ntr.yaml`)
4. Request `Accept-Language` / browser locale → hard fallback `"en"`

### Frontend (`useNtrT`, `<NtrTrans />`, `useNtrLocale`)
```tsx
import { useNtrT, NtrTrans, useNtrLocale, registerSystemTranslations } from "@ntr-os/sdk";
import en from "../locales/en.json";
import fr from "../locales/fr.json";

// Option A: Inline typed translation bundles (instant autocomplete for nested keys)
const MESSAGES = { en, fr } as const;

export function ItemSummary({ count, name }: { count: number; name: string }) {
  const t = useNtrT(MESSAGES);
  const { locale, baseLocale, workspaceDefaultLocale, setLocale, formatDate, formatRelativeTime, formatNumber, formatCurrency } =
    useNtrLocale();

  return (
    <div>
      <p>{t("items.count", { count })}</p>
      {/* Supports {var} interpolation and ICU plurals: "{count, plural, =0 {No items} one {# item} other {# items}}" */}
      <p>
        <NtrTrans
          i18nKey="items.greeting"
          messages={MESSAGES}
          values={{ name }}
          components={{ strong: <strong /> }}
        />
      </p>
      <span>{formatRelativeTime(new Date())} · {formatCurrency(420, "CAD")}</span>
    </div>
  );
}

// Option B: System-ID lookup with lazy loading from i18n.bundles_dir (/assets/systems/<hash>/locales/<locale>.json)
// registerSystemTranslations("acme.internal/ntr/starter", { en, fr });
// const t = useNtrT("acme.internal/ntr/starter");
```
- Automatic fallback chain: `fr-CA` → `fr` → workspace/system default → `en` → key.
- `createNtrTransport()` automatically attaches `X-Ntr-Locale` on every Connect-RPC request.
- On the backend, read `X-Ntr-Locale` (or `ntrcore.LocaleFromContext(ctx)` in Go SDK / `ntrclient.LocaleFromContext(ctx)` in starter's `pkg/ntrclient`) to localize errors, notifications, and emails.

---

## 3. Shell Chrome v2 & `@ntr-os/ui` Primitives

> **HARD RULE:** Do **not** render a second application sidebar inside your System unless strictly content-contextual. The NTR-OS Core Shell owns the far-left Systems Dock, the collapsible Managed Main Menu sidebar, and the Top Bar.

### Managed Main Menu Sidebar (`useNtrSidebar`) & Top Bar (`useNtrTopbar`)
> **Strict `NtrIconName` typing:** All `icon` props on `useNtrSidebar`, `useNtrTopbar`, `useNtrInspectorRail`, and `useNtrSelectionBar` accept the strict `NtrIconName` union declared in `ui/src/ntr-env.d.ts` (matching Core Shell's `iconRegistry.tsx`). Annotate `useMemo<NtrSidebarConfig>(...)` and `useMemo<NtrTopbarConfig>(...)` so TypeScript validates icon names at compile time.

```tsx
import { useMemo } from "react";
import { useNtrSidebar, useNtrTopbar, type NtrSidebarConfig, type NtrTopbarConfig } from "@ntr-os/sdk";

const sidebar = useMemo<NtrSidebarConfig>(
  () => ({
    filterable: true,
    filterPlaceholder: "Filter items…",
    headerActions: [{ id: "refresh", icon: "refresh", label: "Refresh", onClick: reload }],
    headerAction: { label: "New item", shortcut: "N", onClick: () => openCreate() },
    sections: [
      {
        id: "main",
        title: "Workspace",
        collapsible: true,
        onAdd: () => openCreate(),
        items: [
          {
            id: "all",
            kind: "link",
            label: "All items",
            path: "/starter",
            icon: "home",
            badge: count,
            quickAction: { id: "quick-add", icon: "plus", label: "Quick create", onClick: () => openCreate() },
          },
        ],
      },
    ],
    widgets: [{ id: "usage", title: "Quota", icon: "activity", value: "42%", progress: 42, tone: "info" }],
    bottomItems: [{ id: "import", kind: "link", label: "Import CSV", path: "/starter/import", icon: "upload" }],
    footerStatus: { label: "Synced", tone: "success" },
  }),
  [count],
);
useNtrSidebar(sidebar);

useNtrTopbar(
  useMemo<NtrTopbarConfig>(
    () => ({
      breadcrumbs: [{ label: "Starter", path: "/starter" }, { label: "All items" }],
      status: { label: saving ? "Saving…" : "Saved", tone: saving ? "warning" : "success", shimmer: saving },
      center: {
        kind: "segmented",
        id: "view-mode",
        label: "View",
        value: viewMode,
        options: [
          { value: "table", label: "Table" },
          { value: "board", label: "Board" },
        ],
        onChange: setViewMode,
      },
      search: { value: query, placeholder: "Filter items…", onChange: setQuery, onClear: () => setQuery("") },
      subbar: {
        items: [
          {
            kind: "select",
            id: "sort",
            label: "Sort",
            prefix: "Sort:",
            value: sortBy,
            options: [
              { value: "updated", label: "Recently updated" },
              { value: "title", label: "Title" },
            ],
            onChange: setSortBy,
          },
          {
            kind: "filter-menu",
            id: "filters",
            label: "Filter",
            facets: [{ id: "status", label: "Status", mode: "multi", options: [{ value: "open", label: "Open" }] }],
            values: filterValues,
            onChange: setFilterValues,
            onReset: () => setFilterValues({}),
          },
        ],
      },
      canvas: "standard", // or "flush" for edge-to-edge tables/canvases
      items: [
        { id: "presence", kind: "presence", members: activeMembers },
        { id: "create", kind: "button", label: "New item", tone: "primary", onClick: openCreate },
      ],
    }),
    [saving, viewMode, query, sortBy, filterValues, activeMembers],
  ),
);
```

### Managed Chrome v2 & Shell SDK Hooks (`@ntr-os/sdk`)
- **`useNtrInspectorRail(config)`** — docked, drag-resizable, persistent right inspector rail (`storageKey`, auto-injects topbar `PanelRight` toggle + `]` shortcut). Use `useNtrInspector()` for transient drawers or programmatic `dock`/`undock`.
- **`useNtrShortcuts(bindings)`** — registers view keyboard shortcuts and auto-lists them in the Shell `?` Keyboard Shortcuts modal (skips focused inputs unless `allowInInput: true` with a modifier).
- **`useNtrSelectionBar(config)`** — floating bottom bulk-action bar (auto-hides when `count <= 0`).
- **`useNtrAppBadge(unreadCount)`** (Phase 51) — syncs unread counts to the installed PWA OS badge via `navigator.setAppBadge()` / `clearAppBadge()` and clears cleanly on unmount.
- **`useNtrToast()`**, **`useNtrConfirm()`**, **`useNtrCommands([...])`**, **`useNtrBanners()`**, **`useNtrBackgroundTasks()`**, **`useNtrUnsavedChanges(isDirty)`**, **`useNtrBeforeHotSwap(flush)`**, **`useNtrSystemStyles(id, css)`**.
- **`useNtrTheme()`** (4-axis `mode`, `skin`, `accent`, resolved `theme`), **`useNtrPreferences()`**, **`useNtrSystemUserPreferences<T>(systemId)`** (declarative per-user, per-system typed preferences auto-discovered from `option (.ntr.settings.v1.user_preferences_schema)`, rendered in Core Shell **Account Settings → Apps** with optional `user_preferences` custom slot, KMS per-user secrets, live cross-tab sync, and Go backend reads via `ntr.NewUserPreferencesClient(...).GetUserPreferences(...)`), **`useNtrUserState<T>(systemId, key, defaultValue)`** (ephemeral/arbitrary cross-device UI state), **`useNtrPins()`** (+ `<NtrPinButton />`), **`useNtrUserProfile()`**, **`useNtrFeatureGate(key)`**.

### Key Pre-Exposed `@ntr-os/ui` Primitives (Zero Bundle Cost)
Always prefer `@ntr-os/ui` before adding npm packages (Arc Pro available at **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**):
- **Controls & Pickers:** `NtrButton`, `NtrDropdownMenu`, `NtrSelect`, `NtrInput`, `NtrSearchField`, `NtrCheckbox`, **`NtrSwitch`**, **`NtrCombobox`** (searchable + creatable), **`NtrDatePicker`** (calendar + presets), **`NtrDateReel`** (3D momentum date/time reel picker), **`NtrChipGroup`** (spring-animated filter chips with overflow folding), `NtrEmojiPicker`, `NtrCopyButton`, `NtrPrincipalSelector`, **`NtrResourcePicker`** / `NtrEntityPicker` (Core Search + instant empty-query recents).
- **Overlays, Layout & Rich Editing:** `NtrDialog*`, `NtrDrawer*`, `useNtrDrawerItem`, **`NtrPopover*`**, `NtrTooltip`, `NtrConfirmPopover`, `NtrTabs*`, `NtrSegmentedControl`, `NtrCard`, **`NtrResizablePanels`** (`storageKey` persistence), **`NtrReorderableList`** (pointer drag + keyboard reorder), lazy **`NtrRichTextEditor`** (full-blown Markdown/HTML editor with `/` slash commands, per-System `slashCommands`, cross-System `embed_block` UISlot cards, `@` mentions, `#` entity links, inline image preview + lightbox, file attachment chips, paste/drop/picker uploads via `onUploadFile` / `onRemoveMedia`, and durable `ntr-storage://` / `ntr-staged://` helpers `replaceStagedMediaUrls` & `removeMediaReferencesFromMarkdown` — **never bundle your own TipTap**!).
- **Data, Identity & Anti-Flicker Feedback:** **`NtrDataGrid`** (pass `persistKey` + `persistSystemId` to automatically persist per-user column widths, hidden columns, and pinned columns across devices with a built-in *"Reset column layout"* action), `NtrLineChart`, `NtrSparkline`, `NtrGauge`, `NtrSplitBar`, `NtrAnimatedCounter`, **`NtrPrincipalChip`**, **`NtrAvatar`**, `NtrAvatarGroup`, `NtrEntityLink`, `NtrEntitySlots`, `NtrEntityBadges`, `NtrEntityActions`, `NtrPinButton`, `NtrFilePreview`, `NtrMetricCard`, `NtrUsageMeter`, `NtrProgress`, `NtrBadge`, `NtrKbd`, `NtrAlert`, `NtrEmptyState`, **`NtrSkeleton`** (built-in anti-flicker default **`delayMs={150}`**; pass `delayMs={0}` for immediate), `NtrTextShimmer`.

---

## 4. Canonical Business Entities (`ntr.os/apps/business-core` `v0.2.7+` ERP Party Model)

**NEVER** create your own `clients`, `companies`, `organizations`, `suppliers`, `contacts`, `people`, `contracts`, or `projects` tables.

Business Core models Organizations (including internal legal entities) and People under a single canonical **`Party`** supertype (`ntr://ntr.os/apps/business-core/party/<uuid>`) with extensible Party Roles, Commercial Accounts, temporal Party Relationships, unified Contact Mechanisms, generalized Identifications, dual-party Contracts (`ntr://ntr.os/apps/business-core/contract/<uuid>`), and Projects (`ntr://ntr.os/apps/business-core/project/<uuid>`).

1. Declare `ntr.os/apps/business-core` under `dependencies.hard` (or `dependencies.soft`) in `system.ntr.yaml`.
2. Store only canonical UUIDv7 IDs or URNs.
3. Hydrate records in batches via **`ntr.business.v1.PartyService/BatchGetParties`** (and `EngagementService` for Contracts/Projects).
4. Subscribe to live Business Core events via `events.subscribes`:
   - **`ntr.business.v1.PartyMergedEvent`** (re-point stored `source_party_id` / `source_urn` references to `target_party_id` / `target_urn`)
   - `ntr.business.v1.PartyUpsertedEvent`, `PartyArchivedEvent`, `PartyRoleChangedEvent`, `CommercialAccountChangedEvent`, `PartyRelationshipChangedEvent`
   - `ntr.business.v1.ContractUpsertedEvent`, `ntr.business.v1.ProjectUpsertedEvent`
5. Use **`<NtrResourcePicker />`** / `<NtrEntityPicker />` in forms, **`<NtrEntityLink />`** for inline URN/URL hover previews, and `ui.slots` (`entity_panel`, `entity_badge`, `entity_action`, `activity_card`, `activity_action`) targeting `ntr://ntr.os/apps/business-core/party/*`.
6. **Headless Compatibility (Phase 49):** Even if an Admin sets Business Core to **`API only (Headless)`** for non-technical users, `PartyService/BatchGetParties`, Core Search, `<NtrResourcePicker />`, and embedded cross-system slots keep working seamlessly!

### Calling Peer Systems from Go (`pkg/ntrclient`)
```go
// Register ntrclient.IdentityInterceptor() on your Connect server handler once, then:
peer := ntrclient.NewPeerClient(ctx, "ntr.os/apps/business-core")
parties := ntrclient.ConnectClient(peer, businessv1connect.NewPartyServiceClient)
resp, err := parties.BatchGetParties(ctx, ntrclient.ForwardIdentity(ctx, connect.NewRequest(&businessv1.BatchGetPartiesRequest{
    Ids: partyIDs,
})))
```
`pkg/ntrclient` resolves `NTR_PDP_URL` / `NTR_PDP_LOCAL_URL` / `NTR_PDP_ADDR` / `NTR_GATEWAY_URL`, enforces binary Connect-RPC (`application/proto`), and propagates caller identity + `X-Ntr-Locale` headers automatically.

---

## 5. Cross-System UI Slots, Rich Activity Cards & Global Search

### All 13 Manifest UI Slots (`ui.slots` in `system.ntr.yaml`)
Export named React components from `ui/src/index.tsx` accepting `NtrSlotComponentProps` (or `NtrActivityCardProps` for `activity_card`, `NtrEmbedBlockProps` for `embed_block`):
- **`entity_panel`** — contextual card mounted on another System's entity page via `<NtrEntitySlots urn={entity.urn} />`.
- **`entity_badge`** — compact pill mounted via `<NtrEntityBadges urn={entity.urn} />`.
- **`entity_action`** — declarative cross-system button (`action_kind: quick_create | navigate | rpc`) mounted via `<NtrEntityActions urn={...} />` (**zero React bundle required**).
- **`entity_hover_card`** — inline hover preview card triggered automatically whenever any System renders `<NtrEntityLink urn={...} href={...} />` matching `urn_prefix`, `target_urn_pattern`, or `url_patterns`.
- **`overview_widget`** — deprecated and hidden. Migrate to `ui.widgets`.
- **`sidebar_panel`** / **`topbar_pill`** — contextual sidebar widget or admin-approved topbar status pill.
- **`embed_block`** — interactive block embeddable inside **Notes** slash-command menus (`/business-table`, etc.) via `<NtrEmbedBlockHost />` and `useNtrBlockExtensions()`.
- **`admin_settings`** — custom settings UI rendered inside **Administration → Installed Systems → Your System** (receives `settingsContext`).
- **`quick_create`** — global creation modal surfaced in `Cmd+K` from any System (receives `quickCreateContext`: `activePath`, `activeSystemId`, `activeTitle`, `activeUrn`, `onClose`).
- **`user_profile_panel`** — contextual card mounted inside the Shell **User Profile Drawer** when clicking any avatar or `<NtrPrincipalChip />`.
- **`activity_card`** (Phase 50) — rich cross-system card rendered inside `<NtrActivityTimeline />`.
  - Set **`allow_unlicensed_render: true`** in `system.ntr.yaml` so internal users *without* access to your System can still view the card's self-contained `entry.metadata` snapshot on shared timelines (e.g., CRM call logged on a Business Core Person) while `ntr-pdp` strictly blocks all backend RPCs to your System!
  - Check `canAccessSourceSystem` before rendering interactive buttons that call your backend:
    ```tsx
    import type { NtrActivityCardProps } from "@ntr-os/sdk";

    export function CrmCallActivityCard({
      entry,
      resourceUrn,
      isRolledUp,
      canAccessSourceSystem,
      locale,
    }: NtrActivityCardProps) {
      return (
        <div>
          <strong>{entry.title}</strong>
          <p>{entry.summary}</p>
          {/* Only render interactive RPC/navigation actions when viewer has access to your System */}
          {canAccessSourceSystem && (
            <button onClick={() => openRecording(entry.metadata.call_id)}>Listen to call</button>
          )}
        </div>
      );
    }
    ```
  - If your System is uninstalled or the card throws an error, `<NtrActivityTimeline />` automatically falls back to a clean Arc structured card built from `entry.title`, `entry.summary`, `entry.icon`, `entry.bodyMarkdown`, and `entry.metadata`.
- **`activity_action`** (Phase 50) — quick-action button mounted in the `<NtrActivityTimeline />` header (e.g., `"+ Log call"`, `"+ Send email"` — strictly hidden unless the caller holds `required_permission`).

### Cross-System Rich Activity Timeline (`<NtrActivityTimeline />` & `ActivityService`)
- **Frontend:**
  ```tsx
  import { NtrActivityTimeline } from "@ntr-os/sdk";

  <NtrActivityTimeline
    resourceUrn={party.urn}
    systemId="ntr.os/apps/business-core"
    showIncludeSecondaryToggle
    includeSecondaryDefault={false}
    showFilters
    enableRealtime
    allowGuestVisibilityToggle
  />
  ```
- **Backend (`ntr.core.activity.v1.ActivityService/RecordActivityEvent`):**
  - Provide `title`, `summary`, `icon` (`NtrIconName`), `card_slot_id`, self-contained snapshot `metadata` (`map<string, string>`), and `secondary_resource_urns` (e.g., logging a call on a Person URN with `secondary_resource_urns: [orgURN]` automatically rolls it up to the Organization's timeline when `include_secondary: true`!).
  - Visibility levels:
    - `ACTIVITY_VISIBILITY_INTERNAL_ONLY` (default — visible to all internal users who can read the host URN)
    - `ACTIVITY_VISIBILITY_SHARED_WITH_GUESTS` (visible to authorized external guests)
    - `ACTIVITY_VISIBILITY_SOURCE_SYSTEM_ONLY` (strictly hidden unless the viewer *also* has access to `entry.system_id`)
  - Declare filter chips & defaults under `extensions.activity_types[]` in `system.ntr.yaml`.

### Global Search & Executable `Cmd+K` Actions
Use the [provider integration guide](https://os.ntr.dev/docs/search) and [optional Go implementation](examples/search-provider.go.example). Enable search only after implementing `Store` with your current read rules. Use one copy of the generated SDK types in your server. Include the standard search provider descriptor in your bundle with `starter.items.read` on ResolveSearchHits and SearchResources, then mount the provider behind the PDP using the SDK identity interceptor.

```yaml
search_providers:
  - service: ntr.ext.search.v1.SearchProviderService
    required_permission: starter.items.read
    resource_classes: [items]
    capabilities: [indexed, live]
```

Publish versioned binary search events using `ntr.PublishSearchDocument` in the write transaction. Keep content local and restrict the snapshot to approved metadata. Run `searchtest.CheckVisibility` for a unique record under both an authorized and a denied identity, then revoke access and repeat. Confirm the default indexed lookup still works when live search is disabled.

- Declare parameterized `ui.actions[]` in `system.ntr.yaml` to invoke binary Connect-RPC methods directly from `Cmd+K`.

---

## 6. Realtime WebSockets, Per-Channel Ed25519 ACL & Presence (ADR-40 + Phase 51)

Declare channels under `realtime.channels` in `system.ntr.yaml`:
- **`auth_mode: "permission"` (default):** Coarse RBAC checked against `required_permission`.
- **`auth_mode: "channel_token"` + `allow_external: true` (Phase 51):** Per-room/per-channel zero-trust ACL for multiplayer apps (like chat/Slack clones) and invited external guests:
  - Backend mints a short-lived Ed25519 JWT (default 15m, max 1h) bound to `(principal_sub, inst:<installation_id>:<channel>, can_subscribe, can_publish)` via **`ntr.core.realtime.v1.RealtimeService/MintChannelToken`**.
  - Backend kicks a removed/revoked user instantaneously from live WebSockets via **`RealtimeService/RevokeChannelMember`**.
  - Backend publishes messages via `RealtimeService/Publish` or `Broadcast`.

```tsx
import { useNtrChannel, useNtrPresence, useNtrAppBadge } from "@ntr-os/sdk";

// Standard permission-gated OR per-channel Ed25519 token subscription (auto-refreshes before expiry!)
const { connected, lastMessage, publishEphemeral } = useNtrChannel(`rooms:${roomId}`, {
  installationId,
  getToken: async () => (await myClient.getRoomRealtimeToken({ roomId })).token,
  onMessage: (msg) => handleLiveMessage(msg.data),
});

// Live presence + ephemeral state broadcast (e.g. typing indicator)
const { members } = useNtrPresence(`rooms:${roomId}`, {
  installationId,
  getToken: async () => (await myClient.getRoomRealtimeToken({ roomId })).token,
  state: { typing: isTyping },
});

// Sync unread badge to installed PWA OS icon
useNtrAppBadge(unreadCount);
```

---

## 7. Hybrid Mailbox Sync & Google Workspace Gmail (`MailboxService` & `useNtrMailboxes` — Phase 52 / NTR-37)

Build unified inboxes and Deal/Contact email tabs using NTR-OS Core's provider-abstracted **`ntr.core.mailbox.v1.MailboxService`** (Google Workspace / Gmail shipped with incremental OAuth scopes; Microsoft 365 / Outlook drop-in ready) without bulk-ingesting years of email history:

- **Admins configure Google Workspace OAuth once** in *Administration → Connections → Shared Mailboxes* (Client ID + KMS-encrypted Client Secret + optional GCP Pub/Sub topic for near-instant inbound push) and can connect shared team mailboxes (`sales@`, `support@`).
- **Users connect personal Google accounts** in *Account Settings → Connected Mailboxes* (with personal exclusion rules: block addresses/domains or exclude internal coworkers).
- **Hybrid Storage & Complete Gmail Lifecycle:**
  - `ListMailboxLabels(mailbox_id)` returns system and custom folders/labels with unread/total counts.
  - `ListMailboxThreads(mailbox_id, label_ids, unread_only, linked_urn, stored_only, page_size, page_token)` browses live Gmail folders (enriched with local `is_stored` & `linked_urns`) or stored CRM-linked threads.
  - `ModifyMailboxThread(mailbox_id, thread_id | provider_thread_id, mark_read | mark_unread | archive | trash | star | unstar | add_label_ids | remove_label_ids)` mutates thread state in Gmail and local Core Postgres.
  - `SearchMessages(query, mailbox_ids, resource_urn, include_live: true)` runs Postgres full-text search on selectively stored threads **in parallel** with live provider search on the caller's connected mailboxes, deduplicating results and tagging each with `is_stored` and `linked_urns`.
  - `GetThread(mailbox_id, thread_id | provider_thread_id)` serves from Postgres if stored, or fetches live on demand without persisting.
  - `StoreAndLinkThread` / `UnlinkThread` / `SetThreadVisibility` (`PRIVATE` vs `SHARED`) selectively persist and attach threads to Deal/Party/Project URNs.
  - `SyncTrackedAddresses(system_id, addresses, replace_all)` & `SyncMailboxNow(mailbox_id)` register active CRM contact emails and run immediate or background delta sync (60s polling or real-time GCP Pub/Sub push) while respecting privacy exclusions.
  - `SaveMailboxDraft` / `ListMailboxDrafts` / `DeleteMailboxDraft` / `SendMailboxEmail` (with optional `draft_id` to promote and send cleanly via `drafts.send` with zero zombie drafts) sends & threads directly through the user's real Gmail mailbox, emits `ntr.core.mailbox.message_stored` (`MailboxMessageStoredEvent`) on `NTR_EVENTS`, and optionally records an `ActivityEntry` (`mailbox.email_sent`) on linked URNs.
  - `DownloadMailboxAttachment(mailbox_id, message_id, provider_attachment_id)` fetches inbound attachments on demand, lazily caches them in Core Storage, and returns `storage_object_id` + an authorized `download_url`.

### Frontend Hook (`useNtrMailboxes`)
```tsx
import { useNtrMailboxes, mailboxV1 } from "@ntr-os/sdk";

export function DealEmailTab({ dealUrn }: { dealUrn: string }) {
  const mailbox = useNtrMailboxes({ includeShared: true });

  const searchDealEmails = async (query: string) => {
    const res = await mailbox.searchMessages({
      query,
      resourceUrn: dealUrn,
      includeLive: true,
      limit: 25,
    });
    return res.messages;
  };

  const sendReply = async (mailboxId: string, to: string[], subject: string, htmlBody: string) => {
    await mailbox.sendMailboxEmail({
      mailboxId,
      to,
      subject,
      htmlBody,
      linkResourceUrns: [dealUrn],
      visibility: mailboxV1.MailboxThreadVisibility.SHARED,
      recordActivity: true,
    });
  };
  // ...
}
```

---

## 8. Object Storage, AI & Models, Connectors, Sharing & Other Core Services

- **Object Storage (`ntr.core.storage.v1.StorageService` / `StorageProviderService`):**
  - Declare buckets in `system.ntr.yaml` under `infrastructure.object_storage.buckets`.
  - Call `CreateUploadUrl`, `CreateDownloadUrl`, `DeleteObject`; use `<NtrFilePicker />` (`@ntr-os/sdk`) and `<NtrFilePreview />` (`@ntr-os/ui`).
  - Systems can also implement pluggable storage drives (`storage_providers`) or document processors (`extensions.document_processors`, `extensions.file_previewers`).
- **AI & Models + RAG (`ntr.core.ai.v1.AiService`):**
  - **Never store OpenAI, Anthropic, or Gemini API keys inside your System.** Call `Complete`, `StreamComplete`, `Embed` via centrally managed profiles and publish `KnowledgeDocumentIndexedEvent` via `_ntr.outbox`.
- **External OAuth2 Connectors (`ntr.core.connectors.v1.ConnectorsService`):**
  - **Never build OAuth2 flows or store third-party refresh tokens in your DB.** Declare `connectors[]` in `system.ntr.yaml` (`scope: "user"` or `"workspace"`), drop `<NtrConnectButton connectorKey="quickbooks" scope="workspace" />` (`@ntr-os/sdk`) in React, and call `GetAccessToken` / `ProxyRequest` on the backend.
- **Hardened Public Sharing (`ntr.core.sharing.v1.SharingService`):**
  - Declare `public_sharing` in `system.ntr.yaml`, mark read-only RPCs with `allow_public_share: true`, and drop `<NtrShareDialog resourceUrn={item.urn} />` (`@ntr-os/sdk`) into your UI.
- **Transactional & Inbound Email (`ntr.core.email.v1.EmailService` & `InboundEmailService`):**
  - Send transactional email via `SendEmail` (Resend in prod, Mailpit in `make dev`); subscribe to `EmailReceivedEvent` for inbound replies. *(For full user/team Gmail & Outlook sync, use `MailboxService` in Section 7.)*
- **Notifications (`ntr.core.notifications.v1.NotificationService` & `ntr.ext.notifications.v1`):**
  - `SendNotification` (with interactive `NotificationAction` buttons), `SetBadgeCount` (drives Dock icon badge & animations), `PublishBanner`, and pluggable delivery channels (`extensions.notification_channels`).
- **Scheduler (`ntr.core.scheduler.v1.SchedulerService`):** Durable cron & one-shot jobs (no duplicate in-pod goroutine timers).
- **System Settings (`ntr.core.settings.v1.SystemSettingsService`):** Protobuf-annotated `(.ntr.settings.v1.setting)` fields (`secret: true` = KMS-encrypted & write-only) + `admin_settings` UI slot.
- **Feature Gates (`ntr.core.gates.v1.FeatureGateService`):** `(.ntr.options.v1.auth).feature_gate` + `useNtrFeatureGate(key)`.
- **Inbound Webhooks (`webhooks.inbound` & `ntr.core.ingress.v1.IngressService`), Audit Logs (`ntr.core.audit.v1`), and MCP AI Tools (`(.ntr.mcp.v1.tool)`):** See [`docs/BACKEND_RUNTIME_REFERENCE.md`](BACKEND_RUNTIME_REFERENCE.md).

---

## 9. Local Dev Environment Note

When running `make dev` or inspecting a remote instance with `./ntr introspect --remote`, **completely ignore `NTR Fleet` (`agencegro.com/apps/ntr-fleet`) and `Hub Console` (`ntr.os/apps/hub-console`)**: both are restricted platform-admin Systems that require production Hub/fleet credentials and intentionally do not operate in local developer environments.

## Decisions and rich navigation

Use an authenticated workload transport for backend decisions or an administrator session for an admin tool. Core routes the questions together and reports usage. The example uses synthetic data.

```ts
import { createDecisionClient, decision } from "@ntr-os/sdk";

const { answers, usage } = await createDecisionClient(transport).decide({
  systemId: "ntr.os/apps/example",
  state: { subject: "Sign-in fails", body: "The reset link expired." },
  questions: {
    team: decision.choice({ instructions: "Route this request", options: {
      billing: "Payments and invoices", support: "Technical assistance",
    }}),
    outage: decision.boolean({ instructions: "Is everyone blocked?" }),
    impact: decision.score({ instructions: "Assess impact", levels: ["Low", "Medium", "High"] }),
  },
});
const review = answers.outage.probability > 0.7 || answers.team.confidence < 0.8;
```

For experimental images, enable the instance flag and include `experimentalImages: true`, `imageObjectIds: { screen: objectId }` and a question such as `decision.box({ instructions: "Find the error", image: "screen" })`. The object must belong to the calling System. Providers advertise capabilities and question kinds per model.

Use a memoized configuration to keep sidebar actions and JSX stable. Render the returned node inside the System's React providers to keep their context in the header and footer. Legacy calls that ignore the return value still work for self-contained content.

```tsx
import { useMemo } from "react";
import { useNtrSidebar, type NtrSidebarConfig } from "@ntr-os/sdk";

function Workspace({ count, loading }: { count: number; loading: boolean }) {
  const navigation = useMemo<NtrSidebarConfig>(() => ({
    preferredWidth: 280,
    header: <strong>Support</strong>,
    footer: <small>{count} open requests</small>,
    sections: [{
      id: "operations", title: "Operations", accentColor: "#FF4A1F", accentMode: "section",
      items: [
        { id: "incoming", label: "Inbox", path: "/support/inbox", loading,
          leading: { type: "status", tone: "success", label: "Connected" },
          badge: { label: count, tone: "accent", variant: "subtle" } },
        { id: "deploy", label: "Deployments", disabled: true, tooltip: "Available next quarter",
          badge: { label: "Soon", variant: "outline" } },
        { id: "team", label: "Acme Corp", description: "Setup", progress: 65,
          leading: { type: "avatar", fallback: "Acme Corp" }, path: "/support/acme" },
      ],
    }],
  }), [count, loading]);
  const regions = useNtrSidebar(navigation);
  return <>{regions}<main>Workspace</main></>;
}
```

Set `accentColor` and `accentMode` on the configuration, section or item. Modes are `active`, `icons` and `section`. Leading visuals support icon, dot, avatar, logo, initials and status. Progress accepts 0–100 or `"indeterminate"`. Loading and disabled rows suppress navigation and actions. Existing string and numeric badges remain supported.

A System can also export its own named React components and register them under `ui.slots`. For example

```yaml
ui:
  slots:
    - target_slot: sidebar.top
      slot_id: workspace-header
      component_export: WorkspaceHeader
    - target_slot: sidebar.footer
      slot_id: workspace-footer
      component_export: WorkspaceFooter
```

Each region uses the active System's JSX if supplied, otherwise its eligible manifest slots. Keep regions compact. The shell owns scrolling, the System title, settings and resize controls.

## Home dashboard widgets

Read [Widgets](https://os.ntr.dev/docs/widgets.md) before implementing a provider. Use the inventory provider in `system.ntr.yaml` and `ui/src/index.tsx` as a working example.

- `useNtrWidget<TConfig>()` provides `{ config, size, preview, canEdit, refresh, expanded, expandedDetail, setExpanded, chrome, timeframe, powerMode }`.
- `useNtrWidgetQuery(key, load, { refreshMs, invalidateOn })` adds power-aware adaptive refresh (tab visibility, focus/idle, battery, macOS Low Power Mode) plus debounced Valkey realtime channel invalidation (`invalidateOn: ["my:changes"]`).
- Prefer shared `NtrWidget*` primitives (`NtrWidgetSurface` with `padding="none"` / `variant="frameless"`) and Arc data-viz wrappers (`NtrGauge`, `NtrMetricCard`, `NtrSparkline`, `NtrAnimatedCounter`, `NtrTextShimmer`, `NtrLineChart`, `NtrBarChart`, `NtrDonutChart`, `NtrSplitBar`, `NtrActivityHeatmap`, `NtrRealtimeStream`) from `@ntr-os/ui`. Define settings in Protobuf, keep previews strictly synthetic, and verify principal permissions on every backend read/action.
