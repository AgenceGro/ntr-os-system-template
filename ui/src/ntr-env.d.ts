declare module "@ntr-os/sdk" {
  import type { Transport } from "@connectrpc/connect";
  import type React from "react";

  export type NtrSystemStatus = "ok" | "warning" | "error";
  export type NtrThemeMode = "light" | "dark";
  export type NtrThemeModePreference = "light" | "dark" | "system";
  export type NtrThemeSkin = "default" | "paper" | "slate" | "forest" | "high-contrast";
  export type NtrThemeAccent = "neutral" | "blue" | "violet" | "green" | "amber" | "orange" | "coral" | "rose";
  export type NtrDensity = "comfortable" | "compact";
  export type NtrHourFormat = "auto" | "12" | "24";

  export interface NtrUserPreferencesPatch {
    mode?: NtrThemeModePreference;
    skin?: NtrThemeSkin;
    accent?: NtrThemeAccent;
    density?: NtrDensity;
    locale?: string;
    workspaceDefaultLocale?: string;
    setLocale?: (locale: string) => Promise<void> | void;
    localesBaseUrl?: string;
    systemLocalesBaseUrls?: Record<string, string>;
    activityTypes?: NtrActivityTypeDescriptor[];
    principalType?: NtrPrincipalType;
    timezone?: string;
    hourFormat?: NtrHourFormat;
  }

  export type NtrPrincipalType = "INTERNAL" | "EXTERNAL";

  export interface NtrRailIconProps {
    size: number;
    accentColor: string;
    active: boolean;
    hovered: boolean;
    notificationCount: number;
    notificationPulseSeq: number;
    status: NtrSystemStatus;
    reducedMotion: boolean;
  }

  export interface NtrFilePreviewerProps {
    objectId: string;
    presignedUrl: string;
    thumbnailUrl?: string;
    filename: string;
    mimeType: string;
    metadata: Record<string, string>;
    theme: NtrThemeMode;
    installationId: string;
    toast?: NtrToastAPI;
  }

  export interface NtrActivityTypeDescriptor {
    systemId: string;
    systemDisplayName?: string;
    eventType: string;
    label: string;
    icon?: string;
    color?: string;
    cardSlotId?: string;
    defaultVisibility?: string;
  }

  export interface NtrActivityEntry {
    id: string;
    resourceUrn: string;
    systemId: string;
    kind: number;
    parentCommentId: string;
    authorSub: string;
    authorDisplayName: string;
    authorAvatarUrl: string;
    bodyMarkdown: string;
    mentionedSubs: string[];
    mentionedUrns: string[];
    reactions: Array<{ emoji: string; count: number; principalSubs: string[]; reactedByMe: boolean }>;
    visibility: number;
    eventType: string;
    metadata: Record<string, string>;
    createdAt?: { seconds: bigint; nanos?: number };
    editedAt?: { seconds: bigint; nanos?: number };
    deletedAt?: { seconds: bigint; nanos?: number };
    title: string;
    summary: string;
    icon: string;
    cardSlotId: string;
    secondaryResourceUrns: string[];
    isRolledUp: boolean;
    canAccessSourceSystem: boolean;
  }

  export interface NtrActivityCardProps {
    entry: NtrActivityEntry;
    resourceUrn: string;
    isRolledUp: boolean;
    canAccessSourceSystem: boolean;
    locale: string;
  }

  export interface NtrPinnedResource {
    id: string;
    urn: string;
    systemId: string;
    resourceClass?: string;
    title: string;
    subtitle?: string;
    uiPath: string;
    icon?: string;
    pinnedAtUnix?: number;
  }

  export interface NtrPinResourceInput {
    urn: string;
    systemId?: string;
    resourceClass?: string;
    title: string;
    subtitle?: string;
    uiPath: string;
    icon?: string;
  }

  export interface NtrPrincipalInfo {
    id: string;
    displayName: string;
    email: string;
    type?: string;
    avatarUrl?: string;
  }

  export interface NtrPrincipalRecord extends NtrPrincipalInfo {
    /** Canonical subject identifier (e.g. `principal:<uuid>`). */
    sub: string;
    /** Raw ID as returned by IAM (typically without or with `principal:` prefix). */
    rawId?: string;
    /** Account active flag (true for ACTIVE / UNSPECIFIED). */
    active: boolean;
    /** Account status string when available (e.g. ACTIVE, SUSPENDED). */
    status?: string;
  }

  export interface UseNtrPrincipalsResult {
    /** Lookup map indexed by raw ID, normalized ID (without `principal:`), and `principal:<id>`. */
    principalsById: Record<string, NtrPrincipalRecord>;
    /** Ordered list of cached principals (filtered to requested `ids` when `ids` is passed). */
    list: NtrPrincipalRecord[];
    /** True while the initial or forced fetch is in flight. */
    loading: boolean;
    /** Last fetch error message, if any. */
    error: string | null;
    /** Forces a fresh IAM hydration fetch (`BatchResolvePrincipals` / `ListPrincipals`), bypassing the 5-minute TTL. */
    refresh: () => Promise<NtrPrincipalRecord[]>;
  }

  /**
   * Strict union of all icon names supported by the NTR-OS Shell icon registry
   * across Managed Sidebar, Managed Topbar, Inspector Rail, and Selection Bar (Phase 41).
   */
  export type NtrIconName =
    // Core & Admin sidebar icons
    | "shield"
    | "gates"
    | "settings"
    | "sliders"
    | "sliders-horizontal"
    | "audit"
    | "file-search"
    | "systems"
    | "layers"
    | "marketplace"
    | "box"
    | "updates"
    | "arrow-up"
    | "arrow-down"
    | "arrow-left"
    | "arrow-right"
    | "network"
    | "graph"
    | "health"
    | "activity"
    | "ingress"
    | "webhook"
    | "notifications"
    | "bell"
    | "storage"
    | "hard-drive"
    | "drive"
    | "cpu"
    | "server"
    | "home"
    | "user"
    | "users"
    | "gear"
    | "folder"
    | "folder-open"
    | "file"
    | "file-text"
    | "document"
    | "note"
    | "file-check"
    | "file-signature"
    | "contract"
    | "mail"
    | "message"
    | "message-square"
    | "message-circle"
    | "comments"
    | "chat"
    | "globe"
    | "terminal"
    | "sparkles"
    | "trending-up"
    | "archive"
    | "trash"
    | "trash-2"
    | "delete"
    | "key"
    | "link"
    | "link-2"
    | "share"
    | "share-2"
    | "external-link"
    | "pin"
    | "pin-off"
    | "unpin"
    | "plus"
    | "search"
    | "command"
    | "layout-dashboard"
    | "overview"
    | "briefcase"
    | "truck"
    | "building"
    | "building-2"
    | "folder-kanban"
    | "kanban"
    | "upload"
    | "download"
    | "hash"
    | "calendar"
    | "database"
    | "credit-card"
    | "megaphone"
    | "book-open"
    | "brain"
    // Topbar & action icons
    | "maximize"
    | "maximize-2"
    | "fullscreen"
    | "expand"
    | "minimize"
    | "minimize-2"
    | "shrink"
    | "history"
    | "restore"
    | "undo"
    | "rotate-ccw"
    | "refresh"
    | "refresh-cw"
    | "copy"
    | "edit"
    | "pencil"
    | "eye"
    | "preview"
    | "outline"
    | "toc"
    | "panel-right"
    | "panel-right-open"
    | "panel-right-close"
    | "sidebar-right"
    | "panel-left"
    | "sidebar-left"
    | "filter"
    | "x"
    | "close"
    | "more"
    | "more-horizontal"
    // Productivity, workflow & CRM icons (Phase 41)
    | "inbox"
    | "list"
    | "columns"
    | "columns-3"
    | "table"
    | "layout-grid"
    | "circle-dot"
    | "circle-dashed"
    | "check-circle"
    | "check-circle-2"
    | "check-square"
    | "check"
    | "tag"
    | "tags"
    | "clock"
    | "git-branch"
    | "git-pull-request"
    | "paperclip"
    | "star"
    | "bookmark"
    | "flame"
    | "flag"
    | "lock"
    | "unlock"
    | "zap"
    | "alert-triangle"
    | "info"
    | "help-circle"
    | "chevron-down"
    | "chevron-right"
    | "send"
    | "play"
    | "pause"
    | "code"
    | "target"
    | "bar-chart"
    | "pie-chart"
    | "wallet"
    | "receipt"
    | "phone"
    | "phone-off"
    | "headphones"
    | "mic"
    | "mic-off"
    | "volume-2"
    | "volume-x"
    | "bell-off"
    | "map-pin"
    | "wrench"
    | "bug"
    | "rocket"
    | "heart";

  export interface NtrToastOptions {
    id?: string;
    title: string;
    description?: string;
    tone?: "default" | "success" | "warning" | "error";
    durationMs?: number;
    action?: {
      label: string;
      onClick: () => void;
    };
  }

  export interface NtrToastAPI {
    show: (opts: NtrToastOptions) => string;
    success: (title: string, description?: string) => string;
    error: (title: string, description?: string) => string;
    dismiss: (id: string) => void;
  }

  export interface NtrConfirmOptions {
    title: string;
    description: string;
    tone?: "default" | "danger";
    confirmLabel?: string;
    cancelLabel?: string;
    requireTypedValue?: string;
  }

  export interface NtrSidebarRowAction {
    id: string;
    label: string;
    icon?: NtrIconName;
    shortcut?: string;
    disabled?: boolean;
    tone?: "default" | "danger";
    separatorBefore?: boolean;
    onSelect: () => void;
  }

  export type NtrSidebarActionEntry = NtrSidebarRowAction | NtrTopbarMenuEntry;

  export interface NtrSidebarQuickAction {
    id: string;
    icon: NtrIconName;
    label: string;
    tooltip?: string;
    tone?: "default" | "danger";
    disabled?: boolean;
    onClick: () => void;
  }

  export interface NtrSidebarHeaderAction {
    id: string;
    icon: NtrIconName;
    label: string;
    tooltip?: string;
    active?: boolean;
    disabled?: boolean;
    onClick: () => void;
  }

  export interface NtrSidebarWidget {
    id: string;
    title: string;
    icon?: NtrIconName;
    value?: string;
    subtitle?: string;
    progress?: number;
    tone?: "neutral" | "info" | "success" | "warning" | "danger";
    live?: boolean;
    collapsible?: boolean;
    defaultCollapsed?: boolean;
    iconActions?: NtrSidebarQuickAction[];
    action?: { label: string; onClick: () => void };
    onClick?: () => void;
  }

  export type NtrSidebarAccentMode = "active" | "icons" | "section";
  export type NtrSidebarTone = "neutral" | "accent" | "success" | "warning" | "danger";
  export type NtrSidebarPresence = "online" | "away" | "busy" | "offline";

  export interface NtrSidebarAvatarGroupMember {
    src?: string;
    fallback: string;
    presence?: NtrSidebarPresence;
  }

  export interface NtrSidebarBadge {
    label: string | number;
    tone?: NtrSidebarTone;
    variant?: "subtle" | "solid" | "outline";
    tooltip?: string;
  }

  export interface NtrSidebarTrailingActivity {
    icon?: NtrIconName;
    label?: string;
    tone?: NtrSidebarTone;
    variant?: "wash" | "subtle";
    pulse?: boolean;
    tooltip?: string;
  }

  export type NtrSidebarLeading =
    | { type: "icon"; icon: NtrIconName }
    | { type: "dot"; color: string }
    | { type: "avatar" | "logo"; src?: string; fallback: string; presence?: NtrSidebarPresence }
    | { type: "avatar-group"; members: NtrSidebarAvatarGroupMember[] }
    | { type: "initials"; label: string }
    | { type: "status"; tone: NtrSidebarTone; label: string; animated?: boolean };

  export interface NtrSidebarItem {
    accentColor?: string;
    accentMode?: NtrSidebarAccentMode;
    leading?: NtrSidebarLeading;
    description?: string;
    tooltip?: string;
    disabled?: boolean;
    loading?: boolean;
    unread?: boolean;
    muted?: boolean;
    trailingActivity?: NtrSidebarTrailingActivity;
    draggable?: boolean;
    progress?: number | "indeterminate";
    id: string;
    kind?: "link" | "tree" | "divider";
    label?: string;
    path?: string;
    icon?: NtrIconName;
    dotColor?: string;
    badge?: number | string | NtrSidebarBadge;
    badgeTone?: "neutral" | "accent" | "success" | "warning" | "danger";
    onClick?: () => void;
    quickAction?: NtrSidebarQuickAction;
    actions?: NtrSidebarActionEntry[];
    defaultExpanded?: boolean;
    children?: NtrSidebarItem[];
  }

  export interface NtrSidebarSection {
    accentColor?: string;
    accentMode?: NtrSidebarAccentMode;
    id: string;
    title?: string;
    collapsible?: boolean;
    defaultCollapsed?: boolean;
    badge?: number | string | NtrSidebarBadge;
    maxVisible?: number;
    emptyLabel?: string;
    droppable?: boolean;
    onAdd?: () => void;
    addLabel?: string;
    actions?: NtrSidebarActionEntry[];
    items: NtrSidebarItem[];
  }

  export interface NtrContextSwitcherOption {
    id: string;
    label: string;
    meta?: string;
    color?: string;
    icon?: NtrIconName;
  }

  export interface NtrSidebarItemMove {
    itemId: string;
    fromSectionId: string;
    toSectionId: string;
    targetIndex: number;
  }

  export interface NtrSidebarConfig {
    preferredWidth?: number;
    accentColor?: string;
    accentMode?: NtrSidebarAccentMode;
    header?: React.ReactNode;
    footer?: React.ReactNode;
    filterable?: boolean;
    filterPlaceholder?: string;
    filterUnreadToggle?: boolean;
    headerActions?: NtrSidebarHeaderAction[];
    headerAction?: {
      label: string;
      shortcut?: string;
      onClick: () => void;
    };
    contextSwitcher?: {
      label: string;
      options: NtrContextSwitcherOption[];
      selectedId: string;
      onChange: (id: string) => void;
    };
    sections?: NtrSidebarSection[];
    onMoveItem?: (move: NtrSidebarItemMove) => void;
    onReorderSections?: (sectionIds: string[]) => void;
    widgets?: NtrSidebarWidget[];
    bottomItems?: NtrSidebarItem[];
    footerStatus?: {
      label: string;
      detail?: string;
      tone?: "neutral" | "success" | "warning" | "danger";
      shimmer?: boolean;
      progress?: number;
      onClick?: () => void;
    };
  }

  export interface NtrCommandRegistration {
    id: string;
    group: string;
    title: string;
    subtitle?: string;
    shortcut?: string;
    /** Search-only natural-language aliases (never displayed in Cmd+K; e.g. ["new ticket", "open issue"]). */
    aliases?: string[];
    /** Secondary search keywords (never displayed in Cmd+K). */
    keywords?: string[];
    onSelect: () => void;
  }

  export interface NtrBackgroundTask {
    id: string;
    title: string;
    detail?: string;
    progress?: number;
    status: "running" | "done" | "error";
    action?: {
      label: string;
      onClick: () => void;
    };
  }

  export type NtrEntityInspectorAccessTier = "public" | "read" | "write";

  export interface NtrEntityInspectorMetadata {
    title?: string;
    subtitle?: string;
    uiPath?: string;
    icon?: NtrIconName;
    preferredWidth?: number;
    canNavigateFull?: boolean;
  }

  export interface NtrOpenEntityInspectorOptions {
    title?: string;
    subtitle?: string;
    uiPath?: string;
    icon?: NtrIconName;
    preferredWidth?: number;
    replace?: boolean;
  }

  export interface NtrEntityInspectorSlotProps extends NtrSlotComponentProps {
    urn: string;
    uiPath?: string;
    canAccessSourceSystem: boolean;
    allowUnlicensedRender: boolean;
    principalType: NtrPrincipalType;
    accessTier: NtrEntityInspectorAccessTier;
    publicRpc?: string;
    openInSplitView?: (path: string) => void;
    onMetadata?: (meta: NtrEntityInspectorMetadata) => void;
    onBack?: () => void;
    onNavigateFull?: () => void;
  }

  export interface NtrInspectorOptions {
    title: string;
    subtitle?: string;
    resourceUrn?: string;
    content: React.ReactNode;
  }

  export type NtrInspectorRailMode = "docked" | "floating";

  export interface NtrInspectorRailConfig {
    /** Stable key used to persist open/collapsed state, mode, and rail width in localStorage. */
    storageKey?: string;
    title: string;
    subtitle?: string;
    resourceUrn?: string;
    icon?: NtrIconName;
    onBack?: () => void;
    backLabel?: string;
    headerActions?: React.ReactNode;
    content: React.ReactNode;
    /** Default open state when no persisted preference exists (defaults to true). */
    defaultOpen?: boolean;
    /** Default presentation mode when no persisted preference exists (defaults to "docked"). */
    defaultMode?: NtrInspectorRailMode;
    /** Optional controlled open state; omit to let the Shell manage & persist state. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    /** Default width in px (clamped 260..540, defaults to 356). */
    defaultWidth?: number;
    minWidth?: number;
    maxWidth?: number;
    /** Tooltip label for the auto-injected topbar PanelRight toggle button. */
    toggleLabel?: string;
  }

  export type NtrShortcutModifier = "mod" | "meta" | "ctrl" | "alt" | "shift";

  export interface NtrShortcutBinding {
    id: string;
    /** Key value (e.g. "c", "n", "ArrowDown", "Enter"). Case-insensitive for letters. */
    key: string;
    /** Optional modifier(s); `true` or `"mod"` maps to Cmd on macOS and Ctrl elsewhere. */
    mod?: NtrShortcutModifier | NtrShortcutModifier[] | boolean;
    shift?: boolean;
    alt?: boolean;
    /** Human-readable description shown in the Shell `?` Keyboard Shortcuts modal. */
    label: string;
    /** Optional group heading in the `?` modal (defaults to "Current view"). */
    group?: string;
    /** Optional explicit display keycaps for the `?` modal. */
    displayKeys?: string[];
    /** Whether the binding is currently active (defaults to true). */
    enabled?: boolean;
    /** Allow firing while focused in inputs when paired with a modifier (defaults to false). */
    allowInInput?: boolean;
    onTrigger: (event: KeyboardEvent) => void;
  }

  export interface NtrSelectionBarAction {
    id: string;
    label: string;
    icon?: NtrIconName;
    tone?: "default" | "primary" | "danger";
    disabled?: boolean;
    loading?: boolean;
    shortcut?: string;
    onClick: () => void;
  }

  export interface NtrSelectionBarConfig {
    /** Number of selected items; bar hides automatically when count <= 0. */
    count: number;
    /** Optional custom summary label (defaults to "selected"). */
    label?: string;
    actions: NtrSelectionBarAction[];
    clearLabel?: string;
    onClear: () => void;
  }

  export interface NtrQuickCreateContext {
    /** Current browser pathname when Cmd+K was invoked. */
    activePath: string;
    /** Currently mounted System ID, if viewing a System. */
    activeSystemId?: string;
    /** Current page title. */
    activeTitle?: string;
    /** Active entity URN if an inspector/entity context is open. */
    activeUrn?: string;
    /** Closes the Shell quick-create modal. */
    onClose: () => void;
  }

  export interface NtrAdminSettingsSlotContext {
    targetSystemId: string;
    isInstanceAdmin: boolean;
    managedSettings: Record<string, string>;
    managedRevision: bigint;
    refreshSettings: () => Promise<void>;
  }

  export interface NtrSlotComponentProps {
    urn?: string;
    installationId: string;
    navigate: (path: string) => void;
    toast: NtrToastAPI;
    theme: NtrThemeMode;
    context?: Record<string, unknown>;
    settingsContext?: NtrAdminSettingsSlotContext;
    quickCreateContext?: NtrQuickCreateContext;
    onClose?: () => void;
  }

  export interface NtrBannerInput {
    id: string;
    message: string;
    tone?: "info" | "warning" | "danger" | "success";
    dismissible?: boolean;
    actionLabel?: string;
    onAction?: () => void;
  }

  export interface NtrResourcePickRequest {
    title?: string;
    systemId?: string;
    resourceClass?: string;
    placeholder?: string;
  }

  export interface NtrResourcePick {
    urn: string;
    systemId: string;
    resourceClass: string;
    title: string;
    subtitle?: string;
  }

  export interface NtrHostContextValue {
    transport: Transport;
    principal?: NtrPrincipalInfo | null;
    theme?: NtrThemeMode;
    navigate?: (path: string) => void;
    gates?: Record<string, boolean>;
    featureGates?: Record<string, boolean>;
    slots?: SlotRegistration[];
    isStandalone?: boolean;
    setInspectorRailConfig?: (config: NtrInspectorRailConfig | null) => void;
    inspectorRailOpen?: boolean;
    setInspectorRailOpen?: (open: boolean) => void;
    toggleInspectorRail?: () => void;
    registerShortcuts?: (ownerId: string, bindings: NtrShortcutBinding[]) => () => void;
    setSelectionBarConfig?: (config: NtrSelectionBarConfig | null) => void;
    openInspector?: (opts: NtrInspectorOptions) => void;
    closeInspector?: () => void;
    openEntityInspector?: (urn: string, opts?: NtrOpenEntityInspectorOptions) => void;
    popEntityInspector?: () => void;
    closeEntityInspector?: () => void;
    openInSplitView?: (path: string) => void;
    themeModePreference?: NtrThemeModePreference;
    themeSkin?: NtrThemeSkin;
    themeAccent?: NtrThemeAccent;
    density?: NtrDensity;
    locale?: string;
    workspaceDefaultLocale?: string;
    setLocale?: (locale: string) => Promise<void> | void;
    localesBaseUrl?: string;
    systemLocalesBaseUrls?: Record<string, string>;
    activityTypes?: NtrActivityTypeDescriptor[];
    principalType?: NtrPrincipalType;
    timezone?: string;
    hourFormat?: NtrHourFormat;
    systemState?: Record<string, Record<string, unknown>>;
    updatePreferences?: (patch: NtrUserPreferencesPatch) => Promise<void> | void;
    patchSystemState?: (systemId: string, key: string, value: unknown) => Promise<void> | void;
    pins?: NtrPinnedResource[];
    pinsLoading?: boolean;
    pinResource?: (input: NtrPinResourceInput) => Promise<NtrPinnedResource | null>;
    unpinResource?: (urn: string) => Promise<boolean>;
    openUserProfile?: (principalId: string) => void;
    closeUserProfile?: () => void;
    activeUserProfileId?: string | null;
    openQuickCreate?: (slotIdOrSystemId: string, activeUrn?: string) => void;
    publishBanner?: (banner: NtrBannerInput) => void;
    dismissBanner?: (id: string) => void;
    pickResource?: (req?: NtrResourcePickRequest) => Promise<NtrResourcePick | null>;
  }

  export interface NtrRealtimeMessage<T = unknown> {
    channel: string;
    data: T;
    offset?: number;
  }

  export interface NtrPresenceMember {
    clientId: string;
    principalId: string;
    displayName: string;
    state?: Record<string, unknown>;
  }

  export interface NtrChannelSubscribeOptions {
    /** Async token provider for `auth_mode: "channel_token"` Ed25519 channel JWTs (Phase 51). */
    getToken?: () => Promise<string>;
  }

  export interface UseNtrChannelOptions<T = unknown> {
    installationId?: string;
    /** Async token provider for `auth_mode: "channel_token"` channels; auto-refreshes before expiry. */
    getToken?: () => Promise<string>;
    onMessage?: (msg: NtrRealtimeMessage<T>) => void;
    enabled?: boolean;
  }

  export interface UseNtrPresenceOptions {
    installationId?: string;
    /** Async token provider for `auth_mode: "channel_token"` channels; auto-refreshes before expiry. */
    getToken?: () => Promise<string>;
    /** Optional ephemeral presence state broadcast when connected or updated. */
    state?: Record<string, unknown>;
    enabled?: boolean;
  }

  export class NtrRealtimeClient {
    isConnected(): boolean;
    connect(): void;
    disconnect(): void;
    subscribe(
      channel: string,
      listener: (msg: NtrRealtimeMessage) => void,
      options?: NtrChannelSubscribeOptions,
    ): () => void;
    subscribePresence(
      channel: string,
      listener: (members: NtrPresenceMember[]) => void,
      options?: NtrChannelSubscribeOptions,
    ): () => void;
    publishEphemeral(channel: string, data: unknown, options?: { minIntervalMs?: number }): void;
    onConnectionChange(fn: (connected: boolean) => void): () => void;
  }

  export type NtrSlotPlacement =
    | "entity_panel"
    | "entity_badge"
    | "overview_widget"
    | "sidebar_panel"
    | "topbar_pill"
    | "embed_block"
    | "admin_settings"
    | "quick_create"
    | "entity_hover_card"
    | "user_profile_panel"
    | "entity_action"
    | "activity_card"
    | "activity_action"
    | "url_unfurl_card"
    | "entity_inspector";

  export type NtrSlotPreferredSize = "sm" | "md" | "lg";

  export interface NtrEmbedBlockNoteContext {
    noteId?: string;
    noteUrn?: string;
    collectionId?: string;
    documentId?: string;
    documentUrn?: string;
    title?: string;
  }

  export interface NtrEmbedBlockProps<TConfig = Record<string, unknown>> {
    blockType: string;
    systemId: string;
    installationId: string;
    slotId: string;
    config: TConfig;
    onUpdateConfig: (next: TConfig) => void;
    readOnly: boolean;
    noteContext?: NtrEmbedBlockNoteContext;
    navigate: (path: string) => void;
    toast: NtrToastAPI;
    theme: NtrThemeMode;
  }

  export interface SlotRegistration {
    systemId: string;
    systemDisplayName?: string;
    systemVersion?: string;
    installationId: string;
    slotId: string;
    placement: NtrSlotPlacement;
    targetSlot?: string;
    targetUrnPattern?: string;
    title: string;
    exportName: string;
    componentExport?: string;
    entryUrl: string;
    requiredPermission?: string;
    preferredSize?: NtrSlotPreferredSize;
    priority?: number;
    slashTrigger?: string;
    slashAliases?: string[];
    /** Search-only natural-language aliases for Cmd+K discovery (never displayed in UI). */
    aliases?: string[];
    keywords?: string[];
    icon?: string;
    blockType?: string;
    defaultConfigJson?: string;
    targetSystem?: string;
    description?: string;
    /** Phase 43 Entity Hover Card URL route globs (e.g. ["/notes/*"]). */
    urlPatterns?: string[];
    /** Phase 43 Entity Hover Card URN prefix (e.g. "ntr://ntr.os/apps/notes/note/"). */
    urnPrefix?: string;
    /** Phase 46 Declarative Entity Action metadata (`placement: "entity_action"`). */
    actionKind?: "quick_create" | "navigate" | "rpc" | string;
    urlTemplate?: string;
    targetRpc?: string;
    payloadTemplateJson?: string;
    confirmText?: string;
    tone?: "default" | "primary" | "danger" | string;
    quickCreateSlotId?: string;
    /** Phase 50 / NTR-108 Rich Activity Card & Entity Inspector unlicensed render & source-system capability metadata. */
    allowUnlicensedRender?: boolean;
    canAccessSourceSystem?: boolean;
    publicRpc?: string;
    activityCardComponent?: React.ComponentType<NtrActivityCardProps>;
    embedBlockComponent?: React.ComponentType<NtrEmbedBlockProps>;
  }

  export interface NtrPickedFile {
    source: "core" | "provider";
    id: string;
    name: string;
    mimeType: string;
    sizeBytes: number;
    canonicalUrn: string;
    objectId?: string;
    providerKey?: string;
    mountId?: string;
    externalUrl?: string;
  }

  export interface NtrFilePickerProps {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    inline?: boolean;
    multiple?: boolean;
    accept?: string[];
    systemId?: string;
    title?: string;
    className?: string;
    onSelect: (files: NtrPickedFile[]) => void;
    onCancel?: () => void;
  }

  export interface NtrGuestRoleOption {
    value: string;
    label: string;
  }

  export interface NtrGuestInviteModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    systemId: string;
    resourceUrn?: string;
    resourceUrns?: string[];
    availableRoles?: Array<string | NtrGuestRoleOption>;
    defaultRole?: string;
    defaultPersonUrn?: string;
    title?: string;
    className?: string;
    onInvited?: (response: unknown) => void;
  }

  export type NtrConnectionScope = "workspace" | "user";

  export interface NtrConnectButtonProps {
    connectorKey: string;
    scope?: NtrConnectionScope;
    label?: string;
    extraScopes?: string[];
    returnUrl?: string;
    usePopup?: boolean;
    disabled?: boolean;
    className?: string;
    onConnected?: (connection: unknown) => void;
    onDisconnected?: () => void;
    onError?: (error: Error) => void;
  }

  export interface NtrCommentComposerProps {
    resourceUrn: string;
    systemId?: string;
    parentCommentId?: string;
    allowGuestVisibilityToggle?: boolean;
    defaultVisibility?: "internal" | "shared";
    placeholder?: string;
    actionPath?: string;
    autoFocus?: boolean;
    className?: string;
    onPosted?: (entry: NtrActivityEntry) => void;
    onCancel?: () => void;
  }

  export interface NtrActivityTimelineProps {
    resourceUrn: string;
    systemId?: string;
    allowGuestVisibilityToggle?: boolean;
    showChannelLinks?: boolean;
    showComposer?: boolean;
    actionPath?: string;
    /** Phase 50: Initial state for including secondary_resource_urns roll-up entries. */
    includeSecondaryDefault?: boolean;
    /** Phase 50: Show the "Include linked people's activity" toggle in the timeline header. */
    showIncludeSecondaryToggle?: boolean;
    /** Phase 50: Show activity-type filter chips (All / Comments / registered types). Defaults to true. */
    showFilters?: boolean;
    /** Phase 50: Optional explicit allowlist of event_type values displayed as filter chips. */
    filterableEventTypes?: string[];
    /** Phase 50: Optional source system_id filter passed to ListActivity. */
    systemIds?: string[];
    /** Phase 50: Subscribe to live activity updates on this URN when realtime is available. Defaults to true. */
    enableRealtime?: boolean;
    className?: string;
  }

  export interface NtrEmbedBlockHostProps<TConfig = Record<string, unknown>> {
    targetSlot?: string;
    systemId: string;
    slotId: string;
    blockType: string;
    config: TConfig;
    onUpdateConfig: (next: TConfig) => void;
    readOnly: boolean;
    noteContext?: NtrEmbedBlockNoteContext;
  }

  export interface NtrBreadcrumbItem {
    id?: string;
    label: string;
    icon?: NtrIconName;
    path?: string;
    onClick?: () => void;
  }

  export type NtrTopbarTone = "default" | "primary" | "ghost" | "danger";
  export type NtrTopbarOverflow = "auto" | "never" | "menu";
  export type NtrCanvasMode = "standard" | "flush";

  export interface NtrTopbarButtonItem {
    kind: "button";
    id: string;
    label: string;
    icon?: NtrIconName;
    iconOnly?: boolean;
    tone?: NtrTopbarTone;
    shortcut?: string;
    tooltip?: string;
    disabled?: boolean;
    loading?: boolean;
    overflow?: NtrTopbarOverflow;
    onClick: () => void;
  }

  export interface NtrTopbarToggleItem {
    kind: "toggle";
    id: string;
    label: string;
    icon?: NtrIconName;
    iconOnly?: boolean;
    pressed: boolean;
    tooltip?: string;
    disabled?: boolean;
    overflow?: NtrTopbarOverflow;
    onChange: (next: boolean) => void;
  }

  export interface NtrTopbarSegmentedItem {
    kind: "segmented";
    id: string;
    label: string;
    value: string;
    options: Array<{ value: string; label: string; icon?: NtrIconName; tooltip?: string }>;
    overflow?: NtrTopbarOverflow;
    onChange: (value: string) => void;
  }

  export interface NtrTopbarSelectOption {
    value: string;
    label: string;
    icon?: NtrIconName;
    dotColor?: string;
    count?: number;
    disabled?: boolean;
  }

  export interface NtrTopbarSelectItem {
    kind: "select";
    id: string;
    label: string;
    prefix?: string;
    icon?: NtrIconName;
    value: string;
    placeholder?: string;
    options: NtrTopbarSelectOption[];
    clearable?: boolean;
    clearLabel?: string;
    disabled?: boolean;
    tooltip?: string;
    overflow?: NtrTopbarOverflow;
    onChange: (value: string) => void;
  }

  export interface NtrTopbarFilterFacetOption {
    value: string;
    label: string;
    dotColor?: string;
    count?: number;
  }

  export interface NtrTopbarFilterFacet {
    id: string;
    label: string;
    icon?: NtrIconName;
    mode?: "single" | "multi";
    options: NtrTopbarFilterFacetOption[];
  }

  export interface NtrTopbarFilterMenuItem {
    kind: "filter-menu";
    id: string;
    label?: string;
    icon?: NtrIconName;
    facets: NtrTopbarFilterFacet[];
    values: Record<string, string[]>;
    disabled?: boolean;
    tooltip?: string;
    overflow?: NtrTopbarOverflow;
    onChange: (nextValues: Record<string, string[]>) => void;
    onReset?: () => void;
  }

  export interface NtrTopbarGroupItem {
    kind: "group";
    id: string;
    items: Array<NtrTopbarButtonItem | NtrTopbarToggleItem>;
    overflow?: NtrTopbarOverflow;
  }

  export type NtrTopbarMenuEntry =
    | NtrTopbarButtonItem
    | NtrTopbarToggleItem
    | NtrTopbarSegmentedItem
    | NtrTopbarSelectItem
    | { kind: "separator"; id: string };

  export interface NtrTopbarMenuItem {
    kind: "menu";
    id: string;
    label?: string;
    icon?: NtrIconName;
    ariaLabel?: string;
    items: NtrTopbarMenuEntry[];
  }

  export interface NtrTopbarBadgeItem {
    kind: "badge";
    id: string;
    label: string;
    tone?: "neutral" | "info" | "success" | "warning" | "danger";
  }

  export interface NtrAgentSessionStep {
    status: number;
    statusDetail: string;
    startedAt?: { seconds: bigint; nanos: number };
    endedAt?: { seconds: bigint; nanos: number };
  }
  export interface NtrAgentSession {
    /** Oldest first. May be absent on earlier Core releases. */
    recentSteps?: NtrAgentSessionStep[];
    id: string; clientSessionId: string; resourceUrn: string; systemId: string;
    ownerPrincipalId: string; owner?: NtrPrincipalRecord;
    agentName: string; agentClientVersion: string; provider: string; model: string;
    status: number; statusDetail: string;
    startedAt?: { seconds: bigint; nanos: number };
    lastHeartbeatAt?: { seconds: bigint; nanos: number };
    expiresAt?: { seconds: bigint; nanos: number };
  }
  export interface NtrAgentPresenceOptions {
    resourceUrn?: string; resourceUrnPrefix?: string; resourceUrns?: string[];
    systemId?: string; ownerPrincipalId?: string; enabled?: boolean;
  }
  export function useNtrAgentPresence(options: NtrAgentPresenceOptions): {
    sessions: NtrAgentSession[]; byUrn: Record<string, NtrAgentSession[]>;
    loading: boolean; error?: string;
  };
  export interface NtrTopbarPresenceItem {
    agentStyle?: "avatar" | "status_pill" | "auto";
    resourceUrn?: string;
    kind: "presence";
    id: string;
    label?: string;
    max?: number;
    members: Array<{ name: string; src?: string; status?: "online" | "offline" }>;
  }

  export type NtrTopbarItem =
    | NtrTopbarButtonItem
    | NtrTopbarToggleItem
    | NtrTopbarSegmentedItem
    | NtrTopbarSelectItem
    | NtrTopbarFilterMenuItem
    | NtrTopbarGroupItem
    | NtrTopbarMenuItem
    | NtrTopbarBadgeItem
    | NtrTopbarPresenceItem;

  export interface NtrTopbarStatus {
    label: string;
    tone?: "neutral" | "info" | "success" | "warning" | "danger";
    dot?: boolean;
    shimmer?: boolean;
    tooltip?: string;
    onClick?: () => void;
  }

  export interface NtrTopbarSearch {
    value: string;
    placeholder?: string;
    filterCount?: number;
    onChange: (value: string) => void;
    onClear?: () => void;
  }

  export interface NtrTopbarSubbar {
    tone?: "neutral" | "info" | "warning" | "danger";
    label?: string;
    chips?: Array<{ id: string; label: string; onRemove?: () => void }>;
    items?: Array<NtrTopbarButtonItem | NtrTopbarToggleItem | NtrTopbarSelectItem | NtrTopbarFilterMenuItem>;
    onDismiss?: () => void;
  }

  export interface NtrTopbarConfig {
    breadcrumbs?: NtrBreadcrumbItem[];
    status?: NtrTopbarStatus;
    center?: NtrTopbarSegmentedItem;
    search?: NtrTopbarSearch;
    items?: NtrTopbarItem[];
    subbar?: NtrTopbarSubbar;
    canvas?: NtrCanvasMode;
  }

  export interface NtrRelativeTimeFormatter {
    (
      value: Date | string | number,
      opts?: Intl.RelativeTimeFormatOptions & { now?: Date | number },
    ): string;
    (
      value: number,
      unit: Intl.RelativeTimeFormatUnit,
      opts?: Intl.RelativeTimeFormatOptions,
    ): string;
  }

  export interface NtrLocaleAPI {
    locale: string;
    baseLocale: string;
    workspaceDefaultLocale: string;
    setLocale: (locale: string) => Promise<void> | void;
    timezone: string;
    hourFormat: NtrHourFormat;
    formatDate: (v: Date | string | number, opts?: Intl.DateTimeFormatOptions) => string;
    formatTime: (v: Date | string | number, opts?: Intl.DateTimeFormatOptions) => string;
    formatDateTime: (v: Date | string | number, opts?: Intl.DateTimeFormatOptions) => string;
    formatRelativeTime: NtrRelativeTimeFormatter;
    formatNumber: (n: number, opts?: Intl.NumberFormatOptions) => string;
    formatCurrency: (n: number, currency?: string, opts?: Intl.NumberFormatOptions) => string;
  }

  // Phase 48 Internationalization (i18n) SDK
  export type NtrTranslationMessageValue = string | NtrTranslationMessages;
  export interface NtrTranslationMessages {
    [key: string]: NtrTranslationMessageValue;
  }
  export type NtrTranslationBundles = Record<string, NtrTranslationMessages>;
  export type NtrTranslateVars = Record<string, string | number | boolean | null | undefined>;
  export type NtrNestedKeys<T, Prefix extends string = ""> = T extends Record<string, unknown>
    ? string extends keyof T
      ? string
      : {
          [K in Extract<keyof T, string>]: T[K] extends string
            ? `${Prefix}${K}`
            : T[K] extends Record<string, unknown>
              ? NtrNestedKeys<T[K], `${Prefix}${K}.`>
              : `${Prefix}${K}`;
        }[Extract<keyof T, string>]
    : string;
  export type NtrBundleKeys<T extends NtrTranslationBundles> = T extends { en: infer En }
    ? En extends Record<string, unknown>
      ? string extends keyof En
        ? string
        : NtrNestedKeys<En>
      : string
    : string;
  export type NtrTranslateFn<K extends string = string> = ((
    key: K,
    vars?: NtrTranslateVars,
  ) => string) & {
    readonly locale: string;
    readonly baseLocale: string;
  };
  export interface NtrTransProps {
    i18nKey?: string;
    defaults?: string;
    systemId?: string;
    messages?: NtrTranslationBundles;
    values?: NtrTranslateVars;
    components?: Record<
      string,
      React.ReactElement<{ children?: React.ReactNode }> | ((children: React.ReactNode) => React.ReactNode)
    >;
    locale?: string;
  }

  // Phase 52 Hybrid Mailbox Sync SDK
  export interface NtrMailboxClient {
    readonly raw: Record<string, any>;
    listMailboxes: (req?: Record<string, any>) => Promise<any>;
    startMailboxOAuth: (req: Record<string, any>) => Promise<any>;
    completeMailboxOAuth: (req: Record<string, any>) => Promise<any>;
    disconnectMailbox: (req: Record<string, any>) => Promise<any>;
    listExclusions: (req?: Record<string, any>) => Promise<any>;
    setExclusions: (req: Record<string, any>) => Promise<any>;
    searchMessages: (req?: Record<string, any>) => Promise<any>;
    getThread: (req: Record<string, any>) => Promise<any>;
    storeAndLinkThread: (req: Record<string, any>) => Promise<any>;
    unlinkThread: (req: Record<string, any>) => Promise<any>;
    setThreadVisibility: (req: Record<string, any>) => Promise<any>;
    syncTrackedAddresses: (req: Record<string, any>) => Promise<any>;
    sendMailboxEmail: (req: Record<string, any>) => Promise<any>;
    saveMailboxDraft: (req: Record<string, any>) => Promise<any>;
    listMailboxLabels: (req: Record<string, any>) => Promise<any>;
    listMailboxThreads: (req?: Record<string, any>) => Promise<any>;
    modifyMailboxThread: (req: Record<string, any>) => Promise<any>;
    listMailboxDrafts: (req: Record<string, any>) => Promise<any>;
    deleteMailboxDraft: (req: Record<string, any>) => Promise<any>;
    downloadMailboxAttachment: (req: Record<string, any>) => Promise<any>;
    syncMailboxNow: (req: Record<string, any>) => Promise<any>;
  }

  export interface UseNtrMailboxesOptions {
    includeShared?: boolean;
    ownerTypeFilter?: number;
    autoLoad?: boolean;
  }

  export interface UseNtrMailboxesResult extends NtrMailboxClient {
    mailboxes: any[];
    providers: any[];
    loading: boolean;
    error: string | null;
    refresh: () => Promise<any | null>;
  }

  type Instructions = {
      instructions: string;
  };
  export const decision: {
      boolean: (q: Instructions & {
          positive?: string;
          negative?: string;
      }) => {
          type: "boolean";
          instructions: string;
          positive?: string;
          negative?: string;
      };
      choice: <const T extends Record<string, string>>(q: Instructions & {
          options: T;
      }) => {
          type: "choice";
          instructions: string;
          options: T;
      };
      score: (q: Instructions & {
          levels: string[];
      }) => {
          type: "score";
          instructions: string;
          levels: string[];
      };
      box: (q: Instructions & {
          image: string;
      }) => {
          type: "box";
          instructions: string;
          image: string;
      };
  };
  export type DecisionQuestion = ReturnType<(typeof decision)[keyof typeof decision]>;
  type Answer<Q> = Q extends {
      type: "choice";
      options: infer T;
  } ? {
      choice: keyof T;
      probabilities: Record<keyof T, number>;
      confidence: number;
  } : Q extends {
      type: "score";
  } ? {
      score: number;
      probabilities: number[];
      legend: string[];
      confidence: number;
  } : Q extends {
      type: "box";
  } ? {
      top: number;
      left: number;
      right: number;
      bottom: number;
      confidence?: number;
  } : {
      probability: number;
  };
  export function createDecisionClient(transport: Transport): {
      decide<const Q extends Record<string, DecisionQuestion>>(request: {
          state: string | import("@bufbuild/protobuf").JsonValue[] | Record<string, import("@bufbuild/protobuf").JsonValue>;
          questions: Q;
          systemId?: string;
          providerModelId?: string;
          correlationUrn?: string;
          experimentalImages?: boolean;
          imageObjectIds?: Record<string, string>;
      }, options?: import("@connectrpc/connect").CallOptions): Promise<{
          answers: { [K in keyof Q]: Answer<Q[K]>; };
          $typeName: "ntr.core.ai.v1.DecideResponse";
          $unknown?: import("@bufbuild/protobuf").UnknownField[] | undefined;
          usage?: { inputTokens: bigint; outputTokens: bigint; totalTokens: bigint; cachedTokens: bigint; estimatedCostUsd: number } | undefined;
          providerKey: string;
          modelId: string;
          usedFallback: boolean;
          latencyMs: number;
      }>;
  };

  export function createNtrTransport(opts?: {
    baseUrl?: string;
    installationId?: string;
    locale?: string | (() => string | undefined);
  }): Transport;
  export function useNtrHost(): NtrHostContextValue;
  export function useNtrFeatureGate(key: string, fallback?: boolean): boolean;
  export function useNtrSidebar(config: NtrSidebarConfig | null): React.ReactNode;
  export function useNtrTopbar(config: NtrTopbarConfig | null): void;
  export function useNtrToast(): NtrToastAPI;
  export function useNtrConfirm(): (opts: NtrConfirmOptions) => Promise<boolean>;
  export function useNtrCommands(commands: NtrCommandRegistration[]): void;
  export function useNtrBanners(): {
    publish: (banner: NtrBannerInput) => void;
    dismiss: (id: string) => void;
  };
  export function useNtrResourcePicker(): (req?: NtrResourcePickRequest) => Promise<NtrResourcePick | null>;
  export function useNtrSystemStyles(systemId: string, css: string): void;
  export function injectSystemStyles(systemId: string, css: string): () => void;
  export function useNtrTheme(): {
    theme: NtrThemeMode;
    mode: NtrThemeModePreference;
    skin: NtrThemeSkin;
    accent: NtrThemeAccent;
    setTheme: (mode: NtrThemeMode) => void;
    setMode: (mode: NtrThemeModePreference) => void;
    setSkin: (skin: NtrThemeSkin) => void;
    setAccent: (accent: NtrThemeAccent) => void;
  };
  export function useNtrPreferences(): {
    mode: NtrThemeModePreference;
    skin: NtrThemeSkin;
    accent: NtrThemeAccent;
    density: NtrDensity;
    locale: string;
    timezone: string;
    hourFormat: NtrHourFormat;
    setDensity: (density: NtrDensity) => void;
    sidebarCollapsed: boolean;
    toggleSidebar: () => void;
    update: (patch: NtrUserPreferencesPatch) => Promise<void> | void;
  };
  export function useNtrLocale(): NtrLocaleAPI;
  export function useNtrT<TBundles extends NtrTranslationBundles>(
    messages: TBundles,
  ): NtrTranslateFn<NtrBundleKeys<TBundles>>;
  export function useNtrT(
    systemId?: string,
    inlineFallback?: NtrTranslationBundles,
  ): NtrTranslateFn<string>;
  export const NtrTrans: React.FC<NtrTransProps>;
  export function registerSystemTranslations(systemId: string, bundles: NtrTranslationBundles): void;
  export function registerSystemLocalesBaseUrl(systemId: string, localesBaseUrl: string): void;
  export function loadSystemTranslations(
    systemId: string,
    locale: string,
    localesBaseUrl?: string,
    fetcher?: typeof fetch,
  ): Promise<boolean>;
  export function getSystemTranslations(systemId: string): NtrTranslationBundles;
  export function clearSystemTranslations(systemId?: string): void;
  export function normalizeLocale(locale?: string | null): string;
  export function extractBaseLocale(locale?: string | null): string;
  export function getLocaleFallbackChain(locale?: string | null, fallbackLocale?: string): string[];
  export function getActiveLocale(): string | undefined;
  export function setActiveLocale(locale?: string | null): void;
  export function resolveTranslation(
    bundles: NtrTranslationBundles | undefined,
    key: string,
    locale?: string,
    fallbackLocale?: string,
  ): string | undefined;
  export function formatMessage(template: string, vars?: NtrTranslateVars, locale?: string): string;
  export function translate(
    bundles: NtrTranslationBundles | undefined,
    key: string,
    vars?: NtrTranslateVars,
    locale?: string,
    fallbackLocale?: string,
  ): string;
  export function formatRelativeTimeValue(
    locale: string,
    valueOrDate: Date | string | number,
    unitOrOpts?: Intl.RelativeTimeFormatUnit | (Intl.RelativeTimeFormatOptions & { now?: Date | number }),
    maybeOpts?: Intl.RelativeTimeFormatOptions,
  ): string;
  export function useNtrUserState<T>(
    systemId: string,
    key: string,
    defaultValue: T,
  ): [T, (next: T | ((prev: T) => T)) => void];
  export function useNtrPins(): {
    pins: NtrPinnedResource[];
    loading: boolean;
    isPinned: (urn: string) => boolean;
    pin: (input: NtrPinResourceInput) => Promise<NtrPinnedResource | null>;
    unpin: (urn: string) => Promise<boolean>;
    toggle: (input: NtrPinResourceInput) => Promise<boolean>;
  };
  export function useNtrUserProfile(): {
    open: (principalId: string) => void;
    close: () => void;
    activePrincipalId: string | null;
  };
  export type NtrProminenceTone = "live" | "recording" | "warning" | "accent";
  export type NtrProminenceLockMode = "cross-system" | "all";
  export type NtrProminenceWidth = "compact" | "balanced";
  export interface NtrProminenceOptions {
    active: boolean;
    tone?: NtrProminenceTone;
    label?: string;
    sublabel?: string;
    lockNavigation?: NtrProminenceLockMode;
    preventClose?: boolean;
    confirmCloseMessage?: string;
    preferredWidth?: NtrProminenceWidth;
    autoCloseOnEnd?: boolean;
  }
  export function useNtrUnsavedChanges(dirty: boolean, message?: string): void;
  export function useNtrProminence(options: NtrProminenceOptions): void;
  export function useNtrBeforeHotSwap(flush: () => Promise<void> | void): void;
  export function useNtrBackgroundTasks(): {
    upsert: (task: NtrBackgroundTask) => void;
    remove: (id: string) => void;
  };
  export function useNtrInspector(): {
    open: (opts: NtrInspectorOptions) => void;
    close: () => void;
    openEntity: (urn: string, opts?: NtrOpenEntityInspectorOptions) => void;
    popEntity: () => void;
    closeEntity: () => void;
    dock: (config: NtrInspectorRailConfig | null) => void;
    undock: () => void;
    railOpen: boolean;
    setRailOpen: (open: boolean) => void;
    toggleRail: () => void;
  };
  export function useNtrInspectorRail(config: NtrInspectorRailConfig | null): {
    open: boolean;
    setOpen: (open: boolean) => void;
    toggle: () => void;
  };
  export function useNtrShortcuts(bindings: NtrShortcutBinding[]): void;
  export function useNtrSelectionBar(config: NtrSelectionBarConfig | null): void;
  export type NtrViewportOrientation = "portrait" | "landscape";
  export interface NtrViewportInfo {
    width: number;
    height: number;
    isMobile: boolean;
    isTablet: boolean;
    isDesktop: boolean;
    isTouch: boolean;
    orientation: NtrViewportOrientation;
  }
  export function useNtrViewport(): NtrViewportInfo;
  export interface NtrCustomEmoji {
    id: string;
    slug: string;
    name: string;
    imageUrl: string;
    mimeType: string;
    isAnimated: boolean;
    sizeBytes: number;
    createdByPrincipalId: string;
    createdAt?: Date;
  }

  export interface UseNtrCustomEmojisResult {
    emojis: NtrCustomEmoji[];
    bySlug: Record<string, NtrCustomEmoji>;
    uploadsAdminOnly: boolean;
    canUpload: boolean;
    loading: boolean;
    error: string | null;
    refresh: () => Promise<NtrCustomEmoji[]>;
  }

  export function useNtrCustomEmojis(): UseNtrCustomEmojisResult;
  export function useNtrPrincipals(ids?: string[]): UseNtrPrincipalsResult;
  export function normalizePrincipalId(id: string): string;
  export interface UseNtrResolveUrlOptions {
    urn?: string;
    includeHoverCardFallback?: boolean;
    remote?: boolean;
  }

  export interface UseNtrResolveUrlResult {
    slots: SlotRegistration[];
    primarySlot: SlotRegistration | null;
    matched: boolean;
    loading: boolean;
    error: string | null;
  }

  export interface UseNtrEntityInspectorSlotResult {
    slots: SlotRegistration[];
    primarySlot: SlotRegistration | null;
    matched: boolean;
    loading: boolean;
    error: string | null;
  }

  export function resolveNtrEntityInspectorSlots(
    slots: SlotRegistration[],
    options: { urn?: string; url?: string },
  ): SlotRegistration[];
  export function useNtrEntityInspectorSlot(
    urn?: string,
    url?: string,
  ): UseNtrEntityInspectorSlotResult;
  export function matchNtrUrlPattern(pattern: string, rawUrl: string): boolean;
  export function resolveNtrUrlUnfurlSlots(
    slots: SlotRegistration[],
    options: { url?: string; urn?: string; includeHoverCardFallback?: boolean },
  ): SlotRegistration[];
  export function useNtrResolveUrl(
    url?: string,
    options?: UseNtrResolveUrlOptions,
  ): UseNtrResolveUrlResult;
  export function matchNtrUrnPattern(pattern: string, entityUrn: string): boolean;
  export function useNtrBlockExtensions(targetSlot?: string): SlotRegistration[];
  export function useNtrChannel<T = unknown>(
    channel: string,
    options?: UseNtrChannelOptions<T>,
  ): {
    lastMessage: NtrRealtimeMessage<T> | null;
    connected: boolean;
    publishEphemeral: (data: unknown, publishOpts?: { minIntervalMs?: number }) => void;
  };
  export function getSharedRealtimeClient(): NtrRealtimeClient;
  export function useNtrPresence(
    channel: string,
    options?: UseNtrPresenceOptions,
  ): { members: NtrPresenceMember[]; connected: boolean };
  export function useNtrAppBadge(unreadCount: number): void;
  export function useNtrMailboxes(options?: UseNtrMailboxesOptions): UseNtrMailboxesResult;
  export function createNtrMailboxClient(transport: Transport): NtrMailboxClient;
  export function listMailboxes(transport: Transport, req?: Record<string, any>): Promise<any>;
  export function startMailboxOAuth(transport: Transport, req: Record<string, any>): Promise<any>;
  export function completeMailboxOAuth(transport: Transport, req: Record<string, any>): Promise<any>;
  export function disconnectMailbox(transport: Transport, req: Record<string, any>): Promise<any>;
  export function listExclusions(transport: Transport, req?: Record<string, any>): Promise<any>;
  export function setExclusions(transport: Transport, req: Record<string, any>): Promise<any>;
  export function searchMessages(transport: Transport, req?: Record<string, any>): Promise<any>;
  export function getThread(transport: Transport, req: Record<string, any>): Promise<any>;
  export function storeAndLinkThread(transport: Transport, req: Record<string, any>): Promise<any>;
  export function unlinkThread(transport: Transport, req: Record<string, any>): Promise<any>;
  export function setThreadVisibility(transport: Transport, req: Record<string, any>): Promise<any>;
  export function syncTrackedAddresses(transport: Transport, req: Record<string, any>): Promise<any>;
  export function sendMailboxEmail(transport: Transport, req: Record<string, any>): Promise<any>;
  export function saveMailboxDraft(transport: Transport, req: Record<string, any>): Promise<any>;
  export function listMailboxLabels(transport: Transport, req: Record<string, any>): Promise<any>;
  export function listMailboxThreads(transport: Transport, req?: Record<string, any>): Promise<any>;
  export function modifyMailboxThread(transport: Transport, req: Record<string, any>): Promise<any>;
  export function listMailboxDrafts(transport: Transport, req: Record<string, any>): Promise<any>;
  export function deleteMailboxDraft(transport: Transport, req: Record<string, any>): Promise<any>;
  export function downloadMailboxAttachment(transport: Transport, req: Record<string, any>): Promise<any>;
  export function syncMailboxNow(transport: Transport, req: Record<string, any>): Promise<any>;

  // NTR-83 Editor Media Helpers
  export const NTR_STORAGE_URL_PREFIX: string;
  export const NTR_STAGED_URL_PREFIX: string;
  export interface NtrStagedMediaReplacement {
    storageObjectKey?: string;
    url?: string;
    filename?: string;
    contentType?: string;
    sizeBytes?: number;
  }
  export interface NtrEditorMediaRef {
    kind: "storage" | "staged";
    id: string;
    isImage: boolean;
    rawSrc: string;
    label: string;
  }
  export function buildNtrStorageUrl(objectKey: string): string;
  export function parseNtrStorageUrl(src: string): string | null;
  export function buildNtrStagedUrl(localId: string): string;
  export function parseNtrStagedUrl(src: string): string | null;
  export function replaceStagedMediaUrls(markdown: string, mapping: Record<string, NtrStagedMediaReplacement>): string;
  export function removeMediaReferencesFromMarkdown(markdown: string, identifier: string): string;
  export function extractEditorMediaRefs(markdown: string): NtrEditorMediaRef[];

  export interface NtrPublicShareContext {
    shareId: string;
    systemId: string;
    displayName: string;
    resourceUrn: string;
    resourceKind: string;
    title: string;
    includeSubresources: boolean;
    allowWrite: boolean;
    basePath: string;
    subPath: string;
    rpcBaseUrl: string;
    assetBaseUrl: string;
    entryUrl: string;
    exportName: string;
  }

  export interface NtrShareDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    systemId: string;
    resourceUrn: string;
    resourceKind?: string;
    title: string;
    supportsSubresources?: boolean;
    workspaceTabContent?: React.ReactNode;
    defaultTab?: "workspace" | "public";
    onShareChanged?: (share: unknown) => void;
  }

  export const NtrSlot: React.FC<{
    name?: string;
    slotId?: string;
    placement?: NtrSlotPlacement;
    urn?: string;
    context?: Record<string, unknown>;
    componentProps?: Record<string, unknown>;
    fallback?: React.ReactNode;
  }>;
  export const NtrConnectButton: React.FC<NtrConnectButtonProps>;
  export const NtrFilePicker: React.FC<NtrFilePickerProps>;
  export const NtrGuestInviteModal: React.FC<NtrGuestInviteModalProps>;
  export const NtrCommentComposer: React.FC<NtrCommentComposerProps>;
  export const NtrShareDialog: React.FC<NtrShareDialogProps>;
  export const NtrActivityTimeline: React.FC<NtrActivityTimelineProps>;
  export const NtrEmbedBlockHost: <TConfig = Record<string, unknown>>(
    props: NtrEmbedBlockHostProps<TConfig>,
  ) => React.ReactElement | null;

  // Core protobuf service namespaces re-exported from @ntr-os/sdk
  export const iamV1: Record<string, any>;
  export const directoryV1: Record<string, any>;
  export const ingressV1: Record<string, any>;
  export const egressV1: Record<string, any>;
  export const extNotificationsV1: Record<string, any>;
  export const extStorageV1: Record<string, any>;
  export const catalogV1: Record<string, any>;
  export const updatesV1: Record<string, any>;
  export const pdpV1: Record<string, any>;
  export const eventsV1: Record<string, any>;
  export const knowledgeEventsV1: Record<string, any>;
  export const auditV1: Record<string, any>;
  export const emailV1: Record<string, any>;
  export const inboundEmailV1: Record<string, any>;
  export const mailboxV1: Record<string, any>;
  export const storageV1: Record<string, any>;
  export const storageProviderV1: Record<string, any>;
  export const connectorsV1: Record<string, any>;
  export const schedulerV1: Record<string, any>;
  export const portalsV1: Record<string, any>;
  export const sharingV1: Record<string, any>;
  export const activityV1: Record<string, any>;
  export const aiV1: Record<string, any>;
  export const gatesV1: Record<string, any>;
  export const settingsV1: Record<string, any>;
  export const notificationsV1: Record<string, any>;
  export const observabilityV1: Record<string, any>;
  export const realtimeV1: Record<string, any>;
  export const searchV1: Record<string, any>;
  export const uiV1: Record<string, any>;
  export const devV1: Record<string, any>;
  export const manifestV1: Record<string, any>;
}

declare module "@ntr-os/ui" {
  import type React from "react";

  export interface NtrFilePreviewProps {
    objectId: string;
    filename: string;
    mimeType: string;
    mode?: "inline" | "fullscreen";
  }

  export interface NtrPrincipalOption {
    sub: string;
    id: string;
    displayName: string;
    email: string;
    type: "internal" | "external" | "service_account";
    active: boolean;
  }

  export interface NtrPrincipalSelectorProps {
    value?: string;
    onChange: (sub: string, principal: NtrPrincipalOption | null) => void;
    excludeSubs?: string[];
    includeInactive?: boolean;
    placeholder?: string;
    ariaLabel?: string;
    disabled?: boolean;
    className?: string;
    onPrincipalsLoaded?: (principals: NtrPrincipalOption[]) => void;
  }

  export interface NtrCachedPrincipal {
    sub: string;
    id: string;
    displayName: string;
    email: string;
    type: "internal" | "external" | "service_account";
    active: boolean;
    avatarUrl?: string;
  }

  export interface UseNtrPrincipalsResult {
    principalsById: Record<string, NtrCachedPrincipal>;
    list: NtrCachedPrincipal[];
    loading: boolean;
    error: string | null;
    refresh: () => Promise<NtrCachedPrincipal[]>;
  }

  export interface NtrAvatarProps extends React.HTMLAttributes<HTMLSpanElement> {
    principalId?: string;
    name?: string;
    src?: string;
    size?: "xs" | "sm" | "md" | "lg" | "xl";
    status?: "online" | "offline";
    interactive?: boolean;
  }

  export interface NtrPrincipalChipProps extends React.HTMLAttributes<HTMLSpanElement> {
    principalId: string;
    size?: "xs" | "sm" | "md";
    showEmail?: boolean;
    showAvatar?: boolean;
    fallbackName?: string;
    interactive?: boolean;
  }

  export interface NtrEntityOption {
    urn: string;
    id: string;
    systemId: string;
    resourceClass: string;
    title: string;
    subtitle: string;
    uiPath: string;
  }

  export type NtrResourceOption = NtrEntityOption;

  export interface NtrEntityPickerProps {
    value?: string;
    valueLabel?: string;
    onChange?: (entityId: string, option: NtrEntityOption | null) => void;
    multiple?: boolean;
    values?: string[];
    onMultiChange?: (entityIds: string[], options: NtrEntityOption[]) => void;
    system?: string;
    systemIds?: string[];
    entityTypes?: string[];
    resourceClasses?: string[];
    options?: NtrEntityOption[];
    trigger?: React.ReactNode;
    side?: "top" | "right" | "bottom" | "left";
    align?: "start" | "center" | "end";
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    limit?: number;
    placeholder?: string;
    ariaLabel?: string;
    disabled?: boolean;
    className?: string;
  }

  export type NtrResourcePickerProps = NtrEntityPickerProps;

  export interface NtrEmojiSelection {
    emoji: string;
    base: string;
    name: string;
    skinTone: 0 | 1 | 2 | 3 | 4 | 5;
    isCustom?: boolean;
    customSlug?: string;
    imageUrl?: string;
  }

  export interface NtrCustomEmojiProps {
    token: string;
    size?: number | string;
    className?: string;
    style?: React.CSSProperties;
  }

  export interface NtrEmojiPickerProps {
    value?: string;
    onSelect: (emoji: string, selection: NtrEmojiSelection) => void;
    trigger?: React.ReactNode;
    triggerClassName?: string;
    ariaLabel?: string;
    disabled?: boolean;
    side?: "top" | "right" | "bottom" | "left";
    align?: "start" | "center" | "end";
    storageKey?: string | null;
  }

  export interface NtrSelectProps {
    label: string;
    hideLabel?: boolean;
    size?: "sm" | "md";
    description?: string;
    placeholder?: string;
    value?: string;
    defaultValue?: string;
    disabled?: boolean;
    className?: string;
    onValueChange?: (value: string) => void;
    options: { value: string; label: string; disabled?: boolean }[];
  }

  export interface NtrSkeletonProps {
    label?: string;
    lines?: number;
    avatar?: boolean;
    className?: string;
    children?: React.ReactNode;
    loading?: boolean;
    /** Anti-flicker delay in ms before rendering skeleton (defaults to 150; pass 0 for immediate). */
    delayMs?: number;
  }

  export interface NtrTextShimmerProps {
    children: string;
    active?: boolean;
    duration?: number;
    as?: "span" | "p" | "div" | "h2" | "h3" | "h4";
    className?: string;
    id?: string;
  }

  export interface NtrAvatarGroupMember {
    name: string;
    src?: string;
    status?: "online" | "offline";
  }

  export interface NtrAvatarGroupProps {
    members: NtrAvatarGroupMember[];
    max?: number;
    size?: "sm" | "md" | "lg";
    label?: string;
  }

  export interface NtrBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    tone?: "neutral" | "success" | "info" | "warning" | "danger";
    size?: "sm" | "md" | "lg";
    icon?: React.ReactNode;
    dot?: boolean;
    color?: "teal" | "sky" | "orchid" | "violet" | "rose" | "amber";
    outline?: boolean;
    pill?: boolean;
    children?: React.ReactNode;
  }

  export interface NtrButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: "primary" | "secondary" | "ghost" | "danger";
    size?: "sm" | "md" | "lg";
    loading?: boolean;
  }

  export interface NtrDropdownItem {
    label: string;
    onSelect?: () => void;
    disabled?: boolean;
    icon?: React.ReactNode;
    checked?: boolean;
    shortcut?: string;
    destructive?: boolean;
    separatorBefore?: boolean;
  }

  export interface NtrDropdownMenuProps {
    label: string;
    items: NtrDropdownItem[];
    icon?: React.ReactNode;
    variant?: "default" | "icon";
    ariaLabel?: string;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    align?: "start" | "center" | "end";
    side?: "top" | "right" | "bottom" | "left";
  }

  export interface NtrDialogProps {
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    children?: React.ReactNode;
  }

  export interface NtrDialogContentProps {
    title: string;
    description?: string;
    className?: string;
    children: React.ReactNode;
  }

  export interface NtrDrawerProps {
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    children?: React.ReactNode;
  }

  export interface NtrDrawerContentProps {
    title: string;
    description?: string;
    side?: "left" | "right" | "top" | "bottom";
    className?: string;
    children: React.ReactNode;
  }

  export interface NtrMetricCardProps {
    label: string;
    value: number;
    suffix?: string;
    context: string;
    change?: string;
  }

  export interface NtrSegmentedControlOption {
    value: string;
    label: string;
    accessory?: React.ReactNode;
  }

  export interface NtrSegmentedControlProps {
    options: NtrSegmentedControlOption[];
    value: string;
    onValueChange: (value: string) => void;
    label?: string;
    fullWidth?: boolean;
    className?: string;
  }

  export interface NtrInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label: string;
    description?: string;
    error?: string;
  }

  export interface NtrSearchFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
    label: string;
    value: string;
    onValueChange: (value: string) => void;
  }

  export interface NtrAlertProps extends React.HTMLAttributes<HTMLDivElement> {
    tone?: "info" | "success" | "warning" | "danger";
    title: string;
    children?: React.ReactNode;
    open?: boolean;
    onDismiss?: () => void;
  }

  export interface NtrEmptyStateProps {
    title: string;
    description: string;
    action?: React.ReactNode;
    icon?: React.ReactNode;
    className?: string;
    label?: string;
  }

  export interface NtrCheckboxProps {
    label?: string;
    description?: string;
    checked?: boolean | "indeterminate";
    defaultChecked?: boolean | "indeterminate";
    disabled?: boolean;
    onCheckedChange?: (checked: boolean | "indeterminate") => void;
    className?: string;
  }

  export interface NtrCopyButtonProps {
    value: string;
    label?: string;
    className?: string;
    iconOnly?: boolean;
    variant?: "outline" | "plain";
    disabled?: boolean;
    onCopied?: () => void;
  }

  export interface NtrUsageMeterSegment {
    id: string;
    label: string;
    value: number;
  }

  export interface NtrUsageMeterProps {
    label: string;
    segments: NtrUsageMeterSegment[];
    limit: number;
    unit?: string;
    decimals?: number;
    freeLabel?: string;
    overLabel?: string;
    warnAt?: number;
  }

  export interface NtrProgressProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
    value?: number;
    max?: number;
    label?: string;
    showValue?: boolean;
  }

  export interface NtrSwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
    label?: string;
    checked?: boolean;
    defaultChecked?: boolean;
    onCheckedChange?: (checked: boolean) => void;
    required?: boolean;
  }

  export interface NtrPopoverProps {
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    modal?: boolean;
    children?: React.ReactNode;
  }

  export interface NtrPopoverTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    asChild?: boolean;
    children?: React.ReactNode;
  }

  export interface NtrPopoverContentProps extends React.HTMLAttributes<HTMLDivElement> {
    side?: "top" | "right" | "bottom" | "left";
    sideOffset?: number;
    align?: "start" | "center" | "end";
    alignOffset?: number;
    avoidCollisions?: boolean;
    collisionPadding?: number;
    onOpenAutoFocus?: (event: Event) => void;
    onCloseAutoFocus?: (event: Event) => void;
    onEscapeKeyDown?: (event: KeyboardEvent) => void;
    onInteractOutside?: (event: Event) => void;
    children?: React.ReactNode;
  }

  export interface NtrPopoverCloseProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    asChild?: boolean;
    children?: React.ReactNode;
  }

  export interface NtrPopoverAnchorProps extends React.HTMLAttributes<HTMLDivElement> {
    asChild?: boolean;
    children?: React.ReactNode;
  }

  export interface NtrTooltipProps {
    content: React.ReactNode;
    children: React.ReactElement;
    side?: "top" | "bottom" | "left" | "right";
  }

  export type NtrKbdSize = "sm" | "md" | "lg";
  export type NtrKbdPlatform = "auto" | "mac" | "pc";

  export interface NtrKbdProps extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
    keys?: string | readonly string[];
    children?: React.ReactNode;
    size?: NtrKbdSize;
    platform?: NtrKbdPlatform;
    listen?: boolean;
    pressed?: boolean;
    onTrigger?: (event: KeyboardEvent) => void;
  }

  export type NtrConfirmPopoverPhase = "idle" | "confirming" | "working" | "success" | "error";

  export interface NtrConfirmPopoverContext {
    setProgress: (value: number) => void;
    signal: AbortSignal;
  }

  export interface NtrConfirmPopoverProps {
    children: React.ReactNode;
    icon?: React.ReactNode;
    title: React.ReactNode;
    description?: React.ReactNode;
    confirmText?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    pendingLabel?: string;
    successLabel?: string;
    errorTitle?: React.ReactNode;
    retryLabel?: string;
    tone?: "danger" | "neutral";
    onConfirm?: (ctx: NtrConfirmPopoverContext) => void | Promise<unknown>;
    onCancel?: () => void;
    onDone?: () => void;
    onError?: (error: unknown) => void;
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    onPhaseChange?: (phase: NtrConfirmPopoverPhase) => void;
    align?: "start" | "center" | "end";
    side?: "bottom" | "top" | "auto";
    width?: number;
    resultDuration?: number;
    disabled?: boolean;
    className?: string;
    style?: React.CSSProperties;
  }

  export interface NtrCardProps extends React.HTMLAttributes<HTMLElement> {
    title: string;
    description?: string;
    media?: React.ReactNode;
    action?: React.ReactNode;
    avatar?: React.ReactNode;
    meta?: React.ReactNode;
    status?: string;
    details?: React.ReactNode;
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
  }

  export interface NtrComboboxOption {
    value: string;
    label: string;
    description?: string;
    group?: string;
    keywords?: string[];
    icon?: React.ReactNode;
    disabled?: boolean;
  }

  export interface NtrComboboxProps {
    options: NtrComboboxOption[];
    value?: string;
    onChange: (value: string, option: NtrComboboxOption | null) => void;
    placeholder?: string;
    searchPlaceholder?: string;
    emptyLabel?: string;
    ariaLabel?: string;
    clearable?: boolean;
    disabled?: boolean;
    loading?: boolean;
    filter?: boolean;
    onSearchChange?: (query: string) => void;
    trigger?: React.ReactNode;
    side?: "top" | "right" | "bottom" | "left";
    align?: "start" | "center" | "end";
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    creatable?: {
      label?: (query: string) => string;
      onCreate: (query: string) => void;
    };
    className?: string;
  }

  export interface NtrDatePreset {
    label: string;
    getDate: () => Date;
  }

  export interface NtrDatePickerProps {
    value?: string | null;
    onChange: (value: string | null) => void;
    placeholder?: string;
    ariaLabel?: string;
    clearable?: boolean;
    presets?: boolean | NtrDatePreset[];
    minDate?: string | Date;
    maxDate?: string | Date;
    disabledDates?: (date: Date) => boolean;
    locale?: string;
    disabled?: boolean;
    trigger?: React.ReactNode;
    side?: "top" | "right" | "bottom" | "left";
    align?: "start" | "center" | "end";
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    className?: string;
  }

  export interface NtrResizablePanelsProps {
    direction?: "horizontal" | "vertical";
    mobileMode?: "stack" | "tabs" | "keep";
    panelLabels?: [string, string];
    defaultSize?: number;
    minSize?: number;
    maxSize?: number;
    unit?: "percent" | "px";
    storageKey?: string;
    onSizeChange?: (size: number) => void;
    primary?: React.ReactNode;
    secondary?: React.ReactNode;
    children?: [React.ReactNode, React.ReactNode] | React.ReactNode;
    handleAriaLabel?: string;
    className?: string;
    style?: React.CSSProperties;
  }

  export interface NtrReorderMove<T> {
    fromIndex: number;
    toIndex: number;
    item: T;
  }

  export interface NtrReorderItemMeta {
    index: number;
    isDragging: boolean;
    dragHandleProps: React.HTMLAttributes<HTMLElement>;
    moveUp: () => void;
    moveDown: () => void;
    canMoveUp: boolean;
    canMoveDown: boolean;
  }

  export interface NtrReorderableListProps<T> {
    items: T[];
    getKey: (item: T) => string;
    onReorder: (nextItems: T[], move: NtrReorderMove<T>) => void;
    renderItem: (item: T, meta: NtrReorderItemMeta) => React.ReactNode;
    showDefaultHandle?: boolean;
    disabled?: boolean;
    ariaLabel?: string;
    gap?: number;
    className?: string;
    itemClassName?: string;
    style?: React.CSSProperties;
  }

  export interface NtrUploadedMediaResult {
    url?: string;
    storageObjectKey?: string;
    localId?: string;
    staged?: boolean;
    filename?: string;
    contentType?: string;
    sizeBytes?: number;
  }

  export interface NtrRichTextUploadContext {
    source: "paste" | "drop" | "picker" | "slash";
    isImage: boolean;
  }

  export interface NtrRemovedMediaEvent {
    storageObjectKey?: string;
    localId?: string;
    src: string;
    filename?: string;
    isImage: boolean;
  }

  export interface NtrRichTextSlashCommandContext {
    insertMarkdown: (markdown: string) => void;
    insertText: (text: string) => void;
    insertImage: (attrs: {
      src: string;
      alt?: string;
      storageObjectKey?: string;
      localId?: string;
      filename?: string;
      sizeBytes?: number;
    }) => void;
    insertFile: (attrs: {
      src: string;
      filename: string;
      contentType?: string;
      sizeBytes?: number;
      storageObjectKey?: string;
      localId?: string;
    }) => void;
    insertEmbed: (attrs: {
      systemId: string;
      blockType: string;
      config?: Record<string, unknown>;
    }) => void;
    pickFile: (accept?: string) => void;
  }

  export interface NtrRichTextSlashCommand {
    id: string;
    trigger: string;
    aliases?: string[];
    title: string;
    description?: string;
    keywords?: string[];
    group?: string;
    icon?: React.ReactNode;
    run: (ctx: NtrRichTextSlashCommandContext) => void | Promise<void>;
  }

  export interface NtrRichTextEmbedContext {
    documentId: string;
    documentUrn: string;
    title?: string;
  }

  export interface NtrRichTextTriggerItem {
    id: string;
    label: string;
    subtitle?: string;
    icon?: React.ReactNode;
    insertMarkdown?: string;
    insertText?: string;
    href?: string;
  }

  export interface NtrRichTextTrigger {
    id: string;
    char: string;
    minChars?: number;
    items: (query: string) => NtrRichTextTriggerItem[] | Promise<NtrRichTextTriggerItem[]>;
  }

  export interface NtrRichTextEditorHandle {
    clear: () => void;
    focus: () => void;
    insertText: (text: string) => void;
    insertMarkdown: (markdown: string) => void;
    getValue: () => string;
  }

  export interface NtrRichTextEditorProps {
    value?: string;
    defaultValue?: string;
    format?: "markdown" | "html";
    onChange?: (value: string) => void;
    placeholder?: string;
    readOnly?: boolean;
    autoFocus?: boolean;
    showToolbar?: boolean;
    minHeight?: number | string;
    maxHeight?: number | string;
    onLinkClick?: (href: string) => void;
    enableMentions?: boolean;
    enableEntityLinks?: boolean;
    enableSlashCommands?: boolean;
    enableEmbedBlocks?: boolean;
    embedSlotTargets?: string[];
    embedContext?: NtrRichTextEmbedContext;
    slashCommands?: NtrRichTextSlashCommand[];
    onUploadFile?: (
      file: File,
      context: NtrRichTextUploadContext,
    ) => Promise<NtrUploadedMediaResult | null | undefined>;
    onRemoveMedia?: (media: NtrRemovedMediaEvent) => void;
    resolveMediaUrl?: (ref: {
      storageObjectKey?: string;
      localId?: string;
      src: string;
    }) => string | Promise<string | null>;
    stagedPreviewUrls?: Record<string, string>;
    acceptFiles?: string;
    maxFileSizeBytes?: number;
    onMention?: (principal: { id: string; sub: string; displayName: string; email: string }) => void;
    variant?: "document" | "composer";
    toolbarPosition?: "top" | "bottom";
    submitOnEnter?: boolean;
    onSubmit?: (value: string) => void | Promise<void>;
    submitDisabled?: boolean;
    submitLabel?: string;
    triggers?: NtrRichTextTrigger[];
    composerLeadingActions?: React.ReactNode;
    composerTrailingActions?: React.ReactNode;
    enableEmojiShortcodes?: boolean;
    enableEmoticonAutoReplace?: boolean;
    /** Removes the outer card border, radius, and background when embedded inside a custom composite card (NTR-120). */
    borderless?: boolean;
    ariaLabel?: string;
    className?: string;
    style?: React.CSSProperties;
  }

  export interface NtrUrlUnfurlPreview {
    site: string;
    title: string;
    description?: string;
    image?: string;
    favicon?: string;
    badge?: string;
    meta?: string;
    accent?: string;
  }

  export interface NtrUrlUnfurlCardProps {
    url?: string;
    urn?: string;
    preview?: NtrUrlUnfurlPreview;
    collapsible?: boolean;
    defaultCollapsed?: boolean;
    dismissible?: boolean;
    onDismiss?: () => void;
    disableHoverCardFallback?: boolean;
    disablePeek?: boolean;
    remoteResolve?: boolean;
    accentColor?: string;
    className?: string;
    style?: React.CSSProperties;
  }

  export type NtrEntityPreviewCardProps = NtrUrlUnfurlCardProps;

  export interface NtrEntityLinkProps {
    urn?: string;
    href?: string;
    children?: React.ReactNode;
    fallbackLabel?: string;
    variant?: "pill" | "inline";
    disableHoverCard?: boolean;
    peekOnClick?: boolean;
    className?: string;
    style?: React.CSSProperties;
    onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  }

  export const NtrFilePreview: React.FC<NtrFilePreviewProps>;
  export const NtrPrincipalSelector: React.FC<NtrPrincipalSelectorProps>;
  export function useNtrPrincipals(ids?: string[]): UseNtrPrincipalsResult;
  export const NtrPrincipalChip: React.FC<NtrPrincipalChipProps>;
  export const NtrAgentBadge: React.FC<{ session: import("@ntr-os/sdk").NtrAgentSession; size?: "sm" | "md" }>;
  export const NtrAgentPresenceGroup: React.FC<{ sessions: import("@ntr-os/sdk").NtrAgentSession[]; maxVisible?: number; size?: "sm" | "md" }>;
  export const NtrAvatar: React.FC<NtrAvatarProps>;
  export const NtrEntityPicker: React.FC<NtrEntityPickerProps>;
  export const NtrResourcePicker: React.FC<NtrResourcePickerProps>;
  export const NtrEmojiPicker: React.FC<NtrEmojiPickerProps>;
  export const NtrCustomEmoji: React.FC<NtrCustomEmojiProps>;
  export const NtrSelect: React.FC<NtrSelectProps>;
  export const NtrSkeleton: React.FC<NtrSkeletonProps>;
  export const NtrTextShimmer: React.FC<NtrTextShimmerProps>;
  export const NtrAvatarGroup: React.FC<NtrAvatarGroupProps>;
  export const NtrBadge: React.FC<NtrBadgeProps>;
  export const NtrButton: React.FC<NtrButtonProps>;
  export const NtrDropdownMenu: React.FC<NtrDropdownMenuProps>;
  export const NtrDialog: React.FC<NtrDialogProps>;
  export const NtrDialogTrigger: React.FC<NtrPopoverTriggerProps>;
  export const NtrDialogClose: React.FC<NtrPopoverCloseProps>;
  export const NtrDialogContent: React.FC<NtrDialogContentProps>;
  export const NtrDrawer: React.FC<NtrDrawerProps>;
  export const NtrDrawerTrigger: React.FC<NtrPopoverTriggerProps>;
  export const NtrDrawerClose: React.FC<NtrPopoverCloseProps>;
  export const NtrDrawerContent: React.FC<NtrDrawerContentProps>;
  export function useNtrDrawerItem<T>(item: T | null | undefined): T | null | undefined;
  export const NtrMetricCard: React.FC<NtrMetricCardProps>;
  export const NtrSegmentedControl: React.FC<NtrSegmentedControlProps>;
  export const NtrInput: React.FC<NtrInputProps>;
  export const NtrSearchField: React.FC<NtrSearchFieldProps>;
  export const NtrAlert: React.FC<NtrAlertProps>;
  export const NtrEmptyState: React.FC<NtrEmptyStateProps>;
  export const NtrCheckbox: React.FC<NtrCheckboxProps>;
  export const NtrCopyButton: React.FC<NtrCopyButtonProps>;
  export const NtrUsageMeter: React.FC<NtrUsageMeterProps>;
  export const NtrProgress: React.FC<NtrProgressProps>;
  export const NtrSwitch: React.FC<NtrSwitchProps>;
  export const NtrPopover: React.FC<NtrPopoverProps>;
  export const NtrPopoverTrigger: React.FC<NtrPopoverTriggerProps>;
  export const NtrPopoverContent: React.FC<NtrPopoverContentProps>;
  export const NtrPopoverClose: React.FC<NtrPopoverCloseProps>;
  export const NtrPopoverAnchor: React.FC<NtrPopoverAnchorProps>;
  export const NtrTooltip: React.FC<NtrTooltipProps>;
  export const NtrKbd: React.FC<NtrKbdProps>;
  export const NtrConfirmPopover: React.FC<NtrConfirmPopoverProps>;
  export const NtrCard: React.FC<NtrCardProps>;
  export const NtrCombobox: React.FC<NtrComboboxProps>;
  export const NtrDatePicker: React.FC<NtrDatePickerProps>;
  export const NtrResizablePanels: React.FC<NtrResizablePanelsProps>;
  export const NtrReorderableList: <T>(props: NtrReorderableListProps<T>) => React.ReactElement | null;
  export type NtrDataGridValue = string | number | null;
  export type NtrDataGridRow = { id: string; [key: string]: NtrDataGridValue };
  export type NtrDataGridSort = { key: string; dir: "asc" | "desc" };
  export type NtrDataGridFilters = Record<string, string | string[]>;
  export interface NtrDataGridColumn {
    key: string;
    label: string;
    width?: number;
    minWidth?: number;
    type?: "text" | "number" | "currency" | "percent" | "select" | "date";
    decimals?: number;
    editable?: boolean;
    options?: string[];
    pinned?: boolean;
    hidden?: boolean;
    aggregate?: "sum" | "average" | "min" | "max" | "count" | "none";
    sortable?: boolean;
    filterable?: boolean;
    groupable?: boolean;
  }
  export interface NtrDataGridRowsRequest {
    start: number;
    end: number;
    sort: NtrDataGridSort[];
    filters: NtrDataGridFilters;
    search: string;
    signal: AbortSignal;
  }
  export interface NtrDataGridRowsResult {
    rows: NtrDataGridRow[];
    rowCount: number;
    totals?: Record<string, number | null>;
  }
  export interface NtrDataGridRowPatch {
    rowId: string;
    changes: Record<string, NtrDataGridValue>;
  }
  export interface NtrDataGridDataSource {
    getRows: (request: NtrDataGridRowsRequest) => Promise<NtrDataGridRowsResult>;
    updateRows?: (patches: NtrDataGridRowPatch[]) => Promise<void>;
    sourceKey?: string;
    revision?: number | string;
    blockSize?: number;
  }
  export interface NtrDataGridBulkAction {
    label: string;
    icon?: React.ReactNode;
    tone?: "danger";
    onAction: (rows: NtrDataGridRow[]) => void;
  }
  export interface NtrDataGridProps {
    columns: NtrDataGridColumn[];
    rows?: NtrDataGridRow[];
    label: string;
    maxHeight?: number;
    fillHeight?: boolean;
    mobileLayout?: "scroll" | "cards";
    /** Automatically persists column widths, visibility, and pinning per-user in Core User Preferences. */
    persistKey?: string;
    persistSystemId?: string;
    columnWidths?: Record<string, number>;
    defaultColumnWidths?: Record<string, number>;
    onColumnWidthsChange?: (widths: Record<string, number>) => void;
    onResetColumnLayout?: () => void;
    dataSource?: NtrDataGridDataSource;
    exportFormats?: ("csv" | "xlsx")[];
    exportFileName?: string;
    bulkActions?: NtrDataGridBulkAction[];
    canDeleteRows?: boolean;
    totals?: boolean;
    emptyMessage?: string;
    onRowOpen?: (row: NtrDataGridRow) => void;
  }

  export interface NtrTabsProps {
    defaultValue?: string;
    value?: string;
    onValueChange?: (value: string) => void;
    className?: string;
    children?: React.ReactNode;
  }
  export const NtrTabs: React.FC<NtrTabsProps>;
  export const NtrTabsList: React.FC<{ className?: string; children?: React.ReactNode }>;
  export const NtrTabsTrigger: React.FC<{ value: string; disabled?: boolean; className?: string; children?: React.ReactNode }>;
  export const NtrTabsContent: React.FC<{ value: string; className?: string; children?: React.ReactNode }>;

  export interface NtrLineChartSeries {
    key: string;
    label: string;
    color?: string;
    dashed?: boolean;
    area?: boolean;
  }
  export interface NtrLineChartDatum {
    key: string;
    label: string;
    axisLabel?: string;
    values: Record<string, number | undefined>;
  }
  export interface NtrLineChartProps {
    data: NtrLineChartDatum[];
    series: NtrLineChartSeries[];
    label: string;
    unit?: string;
    height?: number;
    formatValue?: (value: number, series: NtrLineChartSeries) => string;
    formatTick?: (value: number) => string;
    loading?: boolean;
    emptyLabel?: string;
    legend?: boolean;
  }
  export const NtrLineChart: React.FC<NtrLineChartProps>;

  export interface NtrSparklineProps {
    data: number[];
    label: string;
    value?: string;
    change?: string;
    tone?: "accent" | "success" | "warning" | "danger";
    width?: number;
    height?: number;
    labels?: string[];
    area?: boolean;
    interactive?: boolean;
  }
  export const NtrSparkline: React.FC<NtrSparklineProps>;

  export interface NtrGaugeThreshold {
    from: number;
    tone: "accent" | "success" | "warning" | "danger";
    label: string;
  }
  export interface NtrGaugeProps {
    value: number;
    min?: number;
    max?: number;
    label: string;
    detail?: string;
    tone?: "accent" | "success" | "warning" | "danger";
    thresholds?: NtrGaugeThreshold[];
  }
  export const NtrGauge: React.FC<NtrGaugeProps>;

  export interface NtrSplitSegment {
    id: string;
    label: string;
    value: number;
    color?: string;
  }
  export interface NtrSplitBarProps {
    segments: readonly NtrSplitSegment[];
    title?: string;
    description?: string;
    unit?: string;
    totalLabel?: string;
    legend?: boolean;
    locale?: string;
    label?: string;
    className?: string;
    style?: React.CSSProperties;
  }
  export const NtrSplitBar: React.FC<NtrSplitBarProps>;

  export interface NtrAnimatedCounterProps {
    value: number;
    label?: string;
    prefix?: string;
    suffix?: string;
    decimals?: number;
    animateOnView?: boolean;
    locale?: string;
  }
  export const NtrAnimatedCounter: React.FC<NtrAnimatedCounterProps>;

  export interface NtrPinButtonProps {
    urn: string;
    systemId?: string;
    resourceClass?: string;
    title: string;
    subtitle?: string;
    uiPath: string;
    icon?: string;
    size?: "sm" | "md" | "lg";
    variant?: "primary" | "secondary" | "ghost" | "danger";
    showLabel?: boolean;
    className?: string;
    style?: React.CSSProperties;
  }
  export const NtrPinButton: React.FC<NtrPinButtonProps>;

  export interface NtrEntityActionsProps {
    urn: string;
    maxInline?: number;
    size?: "sm" | "md";
    context?: Record<string, string>;
    className?: string;
    style?: React.CSSProperties;
  }
  export const NtrEntityActions: React.FC<NtrEntityActionsProps>;

  export interface NtrChipOption {
    value: string;
    label: string;
  }

  export interface NtrChipGroupProps {
    options: NtrChipOption[];
    value: string[];
    onValueChange: (value: string[]) => void;
    label: string;
    multiple?: boolean;
    maxVisible?: number;
    className?: string;
  }

  export type NtrDateReelMode = "datetime" | "date" | "time";

  export interface NtrDateReelPreset {
    label: string;
    value: Date | ((today: Date) => Date);
  }

  export interface NtrDateReelLabels {
    day?: string;
    month?: string;
    date?: string;
    year?: string;
    hour?: string;
    minute?: string;
    period?: string;
    at?: string;
    presets?: string;
    confirm?: string;
    pending?: string;
    done?: string;
    failed?: string;
  }

  export interface NtrDateReelProps {
    mode?: NtrDateReelMode;
    value?: Date;
    defaultValue?: Date;
    onChange?: (value: Date) => void;
    today?: Date;
    minDate?: Date;
    maxDate?: Date;
    minuteStep?: 1 | 5 | 10 | 15 | 30;
    hourCycle?: 12 | 24;
    locale?: string;
    presets?: readonly NtrDateReelPreset[] | false;
    title?: string;
    onConfirm?: (value: Date) => void | Promise<void>;
    labels?: NtrDateReelLabels;
    intro?: boolean;
    speed?: number;
    paused?: boolean;
    accent?: string;
    label?: string;
    className?: string;
    style?: React.CSSProperties;
  }

  export interface PageHeaderProps {
    title: string;
    description?: string;
    actions?: React.ReactNode;
    tabs?: React.ReactNode;
  }

  export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: "primary" | "secondary" | "danger" | "ghost";
    size?: "sm" | "md";
  }

  export interface BadgeProps {
    tone?: "neutral" | "accent" | "success" | "warning" | "danger";
    dot?: boolean;
    children: React.ReactNode;
  }

  export interface StatusDotProps {
    tone?: "neutral" | "success" | "warning" | "danger";
    label: string;
  }

  export interface CardProps {
    title?: string;
    subtitle?: string;
    actions?: React.ReactNode;
    children: React.ReactNode;
  }

  export interface EmptyStateProps {
    title: string;
    description: string;
    action?: React.ReactNode;
  }

  export interface BannerProps {
    severity?: "info" | "success" | "warning" | "error";
    message: string;
    onDismiss?: () => void;
  }

  export const PageHeader: React.FC<PageHeaderProps>;
  export const Button: React.FC<ButtonProps>;
  export const Badge: React.FC<BadgeProps>;
  export const StatusDot: React.FC<StatusDotProps>;
  export const Card: React.FC<CardProps>;
  export const EmptyState: React.FC<EmptyStateProps>;
  export const Banner: React.FC<BannerProps>;
  export const SystemErrorBoundary: React.ComponentType<{ systemId: string; children: React.ReactNode }>;

  export function normalizePrincipalId(id: string): string;
  export function toCanonicalPrincipalSub(id: string): string;
  export const NtrChipGroup: React.FC<NtrChipGroupProps>;
  export const NtrDateReel: React.FC<NtrDateReelProps>;
  export const NtrDataGrid: React.FC<NtrDataGridProps>;
  export const NtrEntitySlots: React.FC<{ urn: string; className?: string }>;
  export const NtrEntityBadges: React.FC<{ urn: string; className?: string }>;
  export const NtrRichTextEditor: React.ForwardRefExoticComponent<
    NtrRichTextEditorProps & React.RefAttributes<NtrRichTextEditorHandle>
  >;
  export interface NtrEntityInspectorProps {
    urn: string;
    uiPath?: string;
    title?: string;
    subtitle?: string;
    onNavigateFull?: () => void;
    onOpenInSplitView?: (path: string) => void;
    onMetadata?: (meta: import("@ntr-os/sdk").NtrEntityInspectorMetadata) => void;
    onBack?: () => void;
    onClose?: () => void;
    showHeader?: boolean;
    className?: string;
    style?: React.CSSProperties;
  }

  export type NtrSpotlightCardSize = "sm" | "md" | "lg" | "xl" | "auto";
  export type NtrSpotlightCardVariant = "card" | "surface" | "frameless";
  export type NtrSpotlightCardTrigger = "button" | "card" | "manual";

  export interface NtrSpotlightCardRenderContext<TDetail = unknown> {
    expanded: boolean;
    detail: TDetail | undefined;
    expand: (detail?: TDetail) => void;
    collapse: () => void;
    toggle: (detail?: TDetail) => void;
  }

  export interface NtrSpotlightCardProps<TDetail = unknown> {
    children: React.ReactNode | ((ctx: NtrSpotlightCardRenderContext<TDetail>) => React.ReactNode);
    expandedContent?: React.ReactNode | ((ctx: NtrSpotlightCardRenderContext<TDetail>) => React.ReactNode);
    expanded?: boolean;
    defaultExpanded?: boolean;
    onExpandedChange?: (expanded: boolean, detail?: TDetail) => void;
    title?: React.ReactNode;
    subtitle?: React.ReactNode;
    headerActions?: React.ReactNode;
    size?: NtrSpotlightCardSize;
    maxWidth?: number | string;
    minHeight?: number | string;
    maxHeight?: number | string;
    variant?: NtrSpotlightCardVariant;
    trigger?: NtrSpotlightCardTrigger;
    expandLabel?: string;
    collapseLabel?: string;
    ariaLabel?: string;
    showCloseButton?: boolean;
    closeOnBackdropClick?: boolean;
    closeOnEscape?: boolean;
    backdropBlur?: boolean;
    disabled?: boolean;
    layoutId?: string;
    className?: string;
    style?: React.CSSProperties;
    expandedClassName?: string;
    expandedStyle?: React.CSSProperties;
  }

  export const NtrSpotlightCard: <TDetail = unknown>(
    props: NtrSpotlightCardProps<TDetail>,
  ) => React.ReactElement | null;
  export const NtrSpotlightGroup: React.FC<{ id?: string; children: React.ReactNode }>;

  export const NtrEntityLink: React.FC<NtrEntityLinkProps>;
  export const NtrEntityInspector: React.FC<NtrEntityInspectorProps>;
  export const NtrUrlUnfurlCard: React.FC<NtrUrlUnfurlCardProps>;
  export const NtrEntityPreviewCard: React.FC<NtrEntityPreviewCardProps>;
}

declare module "@ntr-os/sdk" {
  export type NtrWidgetChrome = "standard" | "bleed" | "frameless";
  export type NtrDashboardTimeframe = "7d" | "30d" | "90d" | "ytd";
  export type NtrPowerMode = "active" | "background" | "power-saver";
  export interface NtrWidgetQueryOptions {
    refreshMs?: number;
    invalidateOn?: string[];
    debounceMs?: number;
  }
  export interface NtrWidgetContext<T = Record<string, unknown>> {
    dashboardId: string;
    widgetId: string;
    installationId: string;
    size: {width: number; height: number};
    config: Readonly<T>;
    preview: boolean;
    canEdit: boolean;
    refreshKey: number;
    refresh: () => void;
    expanded: boolean;
    expandedDetail?: unknown;
    setExpanded: (open: boolean, detail?: unknown) => void;
    chrome: NtrWidgetChrome;
    timeframe: NtrDashboardTimeframe;
    powerMode: NtrPowerMode;
  }
  export function useNtrWidget<T = Record<string, unknown>>(): NtrWidgetContext<T>;
  export function useNtrPowerMode(): NtrPowerMode;
  export function useNtrWidgetQuery<T>(key: string, load: (signal: AbortSignal) => Promise<T>, intervalOrOptions?: number | NtrWidgetQueryOptions): {loading:boolean; data?:T; error?:unknown; powerMode: NtrPowerMode};
  export function recordResourceVisit(transport: import("@connectrpc/connect").Transport, urn: string, installationId: string): Promise<void>;
}

declare module "@ntr-os/ui" {
  import type React from "react";
  export const NtrWidgetSurface: React.FC<React.HTMLAttributes<HTMLDivElement> & { padding?: "default" | "none"; variant?: "card" | "frameless" }>;
  export const NtrGauge: React.ComponentType<any>;
  export const NtrMetricCard: React.ComponentType<any>;
  export const NtrSparkline: React.ComponentType<any>;
  export const NtrAnimatedCounter: React.ComponentType<any>;
  export const NtrTextShimmer: React.ComponentType<any>;
  export const NtrLineChart: React.ComponentType<any>;
  export const NtrSplitBar: React.ComponentType<any>;
  export const NtrUsageMeter: React.ComponentType<any>;
  export const NtrAgentStatus: React.ComponentType<any>;
  export const NtrWidgetStack: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetRow: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetHeader: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetTitle: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetLabel: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetMetric: React.FC<{label?:React.ReactNode;value?:React.ReactNode;children?:React.ReactNode}>;
  export const NtrWidgetDelta: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetCaption: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetList: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetListItem: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetImage: React.FC<React.ComponentProps<"img"> & {alt:string}>;
  export const NtrWidgetProgress: React.FC<React.ComponentProps<"progress">>;
  export const NtrWidgetDivider: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetAction: React.FC<React.ComponentProps<"button">>;
  export const NtrWidgetEmpty: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetError: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetLoading: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetFooter: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetBadge: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetIcon: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetGrid: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetValue: React.FC<React.HTMLAttributes<HTMLDivElement>>;
  export const NtrWidgetLink: React.FC<React.ComponentProps<"a">>;
  export const NtrBarChart: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrDonutChart: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrStreamgraph: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrBrushChart: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrWaffleChart: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrSlopeChart: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrActivityHeatmap: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrRidgeline: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrTreemap: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrBeeswarm: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrSunburst: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrSankeyFlow: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrFunnelChart: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrRadarChart: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrRealtimeStream: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrRaceBarChart: React.ComponentType<{label: string; [prop:string]:unknown}>;
  export const NtrChordDiagram: React.ComponentType<{label: string; [prop:string]:unknown}>;
}

declare module "@ntr-os/preview" {
  import type React from "react";
  import type {
    NtrDensity,
    NtrPrincipalType,
    NtrThemeAccent,
    NtrThemeMode,
    NtrThemeSkin,
  } from "@ntr-os/sdk";

  export type NtrPreviewFontSize = "sm" | "md" | "lg" | "xl";
  export type NtrPreviewControlOption = string | { label: string; value: string };

  export type NtrPreviewControl =
    | { type: "boolean"; label: string; defaultValue: boolean; description?: string }
    | {
        type: "select";
        label: string;
        options: NtrPreviewControlOption[];
        defaultValue: string;
        description?: string;
      }
    | { type: "text"; label: string; defaultValue: string; placeholder?: string; description?: string }
    | {
        type: "number";
        label: string;
        defaultValue: number;
        min?: number;
        max?: number;
        step?: number;
        description?: string;
      };

  export type NtrPreviewControlSchema = Record<string, NtrPreviewControl>;
  export type NtrPreviewControlValues = Record<string, unknown>;

  export interface NtrPreviewEnvironment {
    theme: NtrThemeMode;
    locale: "en" | "fr";
    reduceMotion: boolean;
    skin: NtrThemeSkin;
    accent: NtrThemeAccent;
    density: NtrDensity;
    fontSize: NtrPreviewFontSize;
    principalType: NtrPrincipalType;
  }

  export interface NtrPreviewContext extends NtrPreviewEnvironment {
    controls: NtrPreviewControlValues;
    logAction: (action: string, payload?: unknown) => void;
  }

  export interface NtrPreviewState {
    id: string;
    label: string;
    description?: string;
    width?: number;
    controls?: NtrPreviewControlSchema;
    jsx?: (controls: NtrPreviewControlValues) => string;
    render: (ctx: NtrPreviewContext) => React.ReactNode;
  }

  export interface NtrPreviewSpec {
    id: string;
    title: string;
    category?: string;
    description?: string;
    componentName?: string;
    tags?: string[];
    controls?: NtrPreviewControlSchema;
    states: NtrPreviewState[];
    source?: "fixture" | "catalog";
  }

  export interface NtrPreviewModule {
    default?: NtrPreviewSpec;
    preview?: NtrPreviewSpec;
  }

  export interface NtrPreviewStudioProps {
    loaders?: Record<string, () => Promise<NtrPreviewModule>>;
    specs?: NtrPreviewSpec[];
    initialSlug?: string;
    brandTitle?: string;
    includeUiCatalog?: boolean;
    useMockShell?: boolean;
  }

  export interface PreviewAuditIssue {
    id: string;
    kind: string;
    severity: "error" | "warning";
    category: "geometry" | "contrast" | "touch" | "tokens" | "media";
    summary: string;
    stateId?: string;
    selector?: string;
    rect?: { x: number; y: number; width: number; height: number };
    detail: Record<string, unknown>;
  }

  export interface PreviewAuditReport {
    ok: boolean;
    errorCount: number;
    warningCount: number;
    issueCount: number;
    issues: PreviewAuditIssue[];
    states: Array<{ id: string; label: string; x: number; y: number; width: number; height: number }>;
  }

  export const NtrPreviewStudio: React.ComponentType<NtrPreviewStudioProps>;
  export function runPreviewAudit(root?: ParentNode): Promise<PreviewAuditReport>;
  export function runPreviewGeometryAudit(root?: ParentNode): Promise<PreviewAuditReport>;
  export default NtrPreviewStudio;
}
