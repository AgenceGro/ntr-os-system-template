declare module "@ntr-os/sdk" {
  import type { Transport } from "@connectrpc/connect";
  import type React from "react";

  export type NtrThemeMode = "light" | "dark";
  export type NtrDensity = "comfortable" | "compact";

  export interface NtrPrincipalInfo {
    id: string;
    displayName: string;
    email: string;
    type?: string;
  }

  export interface NtrToastOptions {
    id?: string;
    title: string;
    description?: string;
    tone?: "default" | "success" | "warning" | "error";
    durationMs?: number;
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
  }

  export interface NtrSidebarRowAction {
    id: string;
    label: string;
    icon?: string;
    shortcut?: string;
    disabled?: boolean;
    tone?: "default" | "danger";
    separatorBefore?: boolean;
    onSelect: () => void;
  }

  export type NtrSidebarActionEntry = NtrSidebarRowAction | NtrTopbarMenuEntry;

  export interface NtrSidebarQuickAction {
    id: string;
    icon: string;
    label: string;
    tooltip?: string;
    tone?: "default" | "danger";
    disabled?: boolean;
    onClick: () => void;
  }

  export interface NtrSidebarHeaderAction {
    id: string;
    icon: string;
    label: string;
    tooltip?: string;
    active?: boolean;
    disabled?: boolean;
    onClick: () => void;
  }

  export interface NtrSidebarWidget {
    id: string;
    title: string;
    icon?: string;
    value?: string;
    subtitle?: string;
    progress?: number;
    tone?: "neutral" | "info" | "success" | "warning" | "danger";
    collapsible?: boolean;
    defaultCollapsed?: boolean;
    action?: { label: string; onClick: () => void };
    onClick?: () => void;
  }

  export interface NtrSidebarItem {
    id: string;
    kind?: "link" | "tree" | "divider";
    label?: string;
    path?: string;
    icon?: string;
    dotColor?: string;
    badge?: number | string;
    badgeTone?: "neutral" | "accent" | "success" | "warning" | "danger";
    onClick?: () => void;
    quickAction?: NtrSidebarQuickAction;
    actions?: NtrSidebarActionEntry[];
    defaultExpanded?: boolean;
    children?: NtrSidebarItem[];
  }

  export interface NtrSidebarSection {
    id: string;
    title?: string;
    collapsible?: boolean;
    defaultCollapsed?: boolean;
    onAdd?: () => void;
    addLabel?: string;
    actions?: NtrSidebarActionEntry[];
    items: NtrSidebarItem[];
  }

  export interface NtrSidebarConfig {
    filterable?: boolean;
    filterPlaceholder?: string;
    headerActions?: NtrSidebarHeaderAction[];
    headerAction?: {
      label: string;
      shortcut?: string;
      onClick: () => void;
    };
    sections?: NtrSidebarSection[];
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
    onSelect: () => void;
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
  }

  export interface NtrHostContextValue {
    transport: Transport;
    principal?: NtrPrincipalInfo | null;
    theme?: NtrThemeMode;
    navigate?: (path: string) => void;
    gates?: Record<string, boolean>;
    isStandalone?: boolean;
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
  }

  export class NtrRealtimeClient {
    isConnected(): boolean;
    connect(): void;
    subscribe(channel: string, listener: (msg: NtrRealtimeMessage) => void): () => void;
    subscribePresence(channel: string, listener: (members: NtrPresenceMember[]) => void): () => void;
    onConnectionChange(fn: (connected: boolean) => void): () => void;
  }

  export type NtrSlotPlacement =
    | "entity_panel"
    | "entity_badge"
    | "overview_widget"
    | "sidebar_panel"
    | "embed_block";

  export interface NtrEmbedBlockNoteContext {
    noteId?: string;
    noteUrn?: string;
    collectionId?: string;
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
    title: string;
    exportName: string;
    entryUrl: string;
    requiredPermission?: string;
    priority?: number;
    slashTrigger?: string;
    slashAliases?: string[];
    keywords?: string[];
    icon?: string;
    blockType?: string;
    defaultConfigJson?: string;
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

  export interface NtrGuestInviteModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    systemId: string;
    resourceUrn?: string;
    resourceUrns?: string[];
    availableRoles?: Array<string | { value: string; label: string }>;
    defaultRole?: string;
    defaultPersonUrn?: string;
    title?: string;
    className?: string;
    onInvited?: (response: unknown) => void;
  }

  export interface NtrActivityTimelineProps {
    resourceUrn: string;
    systemId?: string;
    allowGuestVisibilityToggle?: boolean;
    showChannelLinks?: boolean;
    showComposer?: boolean;
    actionPath?: string;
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
    icon?: string;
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
    icon?: string;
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
    icon?: string;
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
    options: Array<{ value: string; label: string; icon?: string; tooltip?: string }>;
    overflow?: NtrTopbarOverflow;
    onChange: (value: string) => void;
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
    | { kind: "separator"; id: string };

  export interface NtrTopbarMenuItem {
    kind: "menu";
    id: string;
    label?: string;
    icon?: string;
    ariaLabel?: string;
    items: NtrTopbarMenuEntry[];
  }

  export interface NtrTopbarBadgeItem {
    kind: "badge";
    id: string;
    label: string;
    tone?: "neutral" | "info" | "success" | "warning" | "danger";
  }

  export interface NtrTopbarPresenceItem {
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
    items?: Array<NtrTopbarButtonItem | NtrTopbarToggleItem>;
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

  export function createNtrTransport(opts?: { baseUrl?: string; installationId?: string }): Transport;
  export function useNtrHost(): NtrHostContextValue;
  export function useNtrFeatureGate(key: string, fallback?: boolean): boolean;
  export function useNtrSidebar(config: NtrSidebarConfig | null): void;
  export function useNtrTopbar(config: NtrTopbarConfig | null): void;
  export function useNtrToast(): NtrToastAPI;
  export function useNtrConfirm(): (opts: NtrConfirmOptions) => Promise<boolean>;
  export function useNtrCommands(commands: NtrCommandRegistration[]): void;
  export function useNtrSystemStyles(systemId: string, css: string): void;
  export function injectSystemStyles(systemId: string, css: string): () => void;
  export function useNtrTheme(): NtrThemeMode;
  export function useNtrPreferences(): { theme: NtrThemeMode; density: NtrDensity };
  export function useNtrUnsavedChanges(dirty: boolean): void;
  export function useNtrBlockExtensions(targetSlot?: string): SlotRegistration[];
  export function useNtrChannel<T = unknown>(channel: string | null, listener: (msg: NtrRealtimeMessage<T>) => void): void;
  export function getSharedRealtimeClient(): NtrRealtimeClient;
  export function useNtrPresence(channel: string | null): NtrPresenceMember[];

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

  export const NtrFilePicker: React.FC<NtrFilePickerProps>;
  export const NtrGuestInviteModal: React.FC<NtrGuestInviteModalProps>;
  export const NtrShareDialog: React.FC<NtrShareDialogProps>;
  export const NtrActivityTimeline: React.FC<NtrActivityTimelineProps>;
  export const NtrEmbedBlockHost: <TConfig = Record<string, unknown>>(
    props: NtrEmbedBlockHostProps<TConfig>,
  ) => React.ReactElement | null;

  // Core protobuf service namespaces re-exported from @ntr-os/sdk
  export const iamV1: Record<string, any>;
  export const directoryV1: Record<string, any>;
  export const storageV1: Record<string, any>;
  export const searchV1: Record<string, any>;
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

  export interface NtrEmojiPickerProps {
    value?: string;
    onSelect: (emoji: string) => void;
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

  export const NtrFilePreview: React.FC<NtrFilePreviewProps>;
  export const NtrPrincipalSelector: React.FC<NtrPrincipalSelectorProps>;
  export const NtrEmojiPicker: React.FC<NtrEmojiPickerProps>;
  export const NtrSelect: React.FC<NtrSelectProps>;
  export const NtrSkeleton: React.FC<NtrSkeletonProps>;
  export const NtrTextShimmer: React.FC<NtrTextShimmerProps>;
  export const NtrAvatarGroup: React.FC<NtrAvatarGroupProps>;
  export const NtrBadge: React.FC<NtrBadgeProps>;
  export const NtrButton: React.FC<NtrButtonProps>;
  export const NtrDropdownMenu: React.FC<NtrDropdownMenuProps>;
  export const NtrDialog: React.FC<NtrDialogProps>;
  export const NtrDialogContent: React.FC<NtrDialogContentProps>;
  export const NtrDrawer: React.FC<NtrDrawerProps>;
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
}
