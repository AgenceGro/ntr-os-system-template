declare module "@ntr-os/sdk" {
  import type { Transport } from "@connectrpc/connect";
  import type React from "react";

  export type NtrThemeMode = "light" | "dark";
  export type NtrDensity = "comfortable" | "compact";

  export interface NtrPrincipalInfo {
    id: string;
    displayName: string;
    email: string;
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
    tone?: "default" | "danger";
    onSelect: () => void;
  }

  export interface NtrSidebarItem {
    id: string;
    kind?: "link" | "tree" | "divider";
    label?: string;
    path?: string;
    icon?: string;
    dotColor?: string;
    badge?: number | string;
    onClick?: () => void;
    actions?: NtrSidebarRowAction[];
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
    items: NtrSidebarItem[];
  }

  export interface NtrSidebarConfig {
    headerAction?: {
      label: string;
      shortcut?: string;
      onClick: () => void;
    };
    sections?: NtrSidebarSection[];
    footerStatus?: {
      label: string;
      detail?: string;
      tone?: "neutral" | "success" | "warning" | "danger";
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

  export interface NtrSlotComponentProps {
    urn?: string;
    installationId: string;
    navigate: (path: string) => void;
    toast: NtrToastAPI;
    theme: NtrThemeMode;
    context?: Record<string, unknown>;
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
    onConnectionChange(fn: (connected: boolean) => void): () => void;
  }

  export function createNtrTransport(opts?: { baseUrl?: string; installationId?: string }): Transport;
  export function useNtrHost(): NtrHostContextValue;
  export function useNtrFeatureGate(key: string, fallback?: boolean): boolean;
  export function useNtrSidebar(config: NtrSidebarConfig | null): void;
  export function useNtrToast(): NtrToastAPI;
  export function useNtrConfirm(): (opts: NtrConfirmOptions) => Promise<boolean>;
  export function useNtrCommands(commands: NtrCommandRegistration[]): void;
  export function getSharedRealtimeClient(): NtrRealtimeClient;
  export function useNtrPresence(channel: string | null): NtrPresenceMember[];

  // Core protobuf service namespaces re-exported from @ntr-os/sdk
  export const iamV1: Record<string, any>;
  export const directoryV1: Record<string, any>;
  export const storageV1: Record<string, any>;
}

declare module "@ntr-os/ui" {
  import type React from "react";

  export interface NtrFilePreviewProps {
    objectId: string;
    filename: string;
    mimeType: string;
    mode?: "inline" | "fullscreen";
  }

  export const NtrFilePreview: React.FC<NtrFilePreviewProps>;
}
