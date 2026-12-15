import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@connectrpc/connect";
import {
  useNtrHost,
  useNtrSidebar,
  useNtrSystemStyles,
  useNtrToast,
  useNtrTopbar,
  type NtrSidebarConfig,
  type NtrTopbarConfig,
} from "@ntr-os/sdk";
import {
  NtrAlert,
  NtrBadge,
  NtrButton,
  NtrEmptyState,
  NtrInput,
  NtrSkeleton,
} from "@ntr-os/ui";
import { ItemService, type Item } from "./gen/acme/ntr/starter/items/v1/items_pb.js";

export interface SystemAppProps {
  path: string;
}

const STARTER_CSS = `
.ntr-starter-root {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 920px;
  padding: 24px 28px;
  color: var(--foreground);
  font-family: var(--font-body);
}
.ntr-starter-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.ntr-starter-title {
  margin: 0;
  font-size: var(--text-lg, 1.375rem);
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--foreground);
}
.ntr-starter-subtitle {
  margin: 4px 0 0;
  font-size: var(--text-sm, 0.875rem);
  color: var(--text-secondary);
}
.ntr-starter-form {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}
.ntr-starter-form-grow {
  flex: 1;
  min-width: 0;
}
.ntr-starter-surface {
  border: 1px solid var(--border);
  border-radius: var(--radius-surface, 16px);
  background: var(--surface);
  overflow: hidden;
}
.ntr-starter-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.ntr-starter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-top: 1px solid var(--border-subtle, var(--border));
}
.ntr-starter-row:first-child {
  border-top: none;
}
.ntr-starter-row-title {
  font-size: var(--text-sm, 0.875rem);
  font-weight: 500;
  color: var(--foreground);
}
.ntr-starter-mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: var(--text-xs, 0.75rem);
  color: var(--text-muted);
}
`;

/**
 * Default ESM micro-frontend entrypoint dynamically mounted by the NTR-OS Core Shell.
 *
 * Demonstrates canonical NTR-OS patterns:
 * - Binary Protobuf Connect-RPC over the Shell's shared transport (ntr-gateway -> ntr-pdp -> 127.0.0.1:9090)
 * - Managed Main Menu sidebar via `useNtrSidebar()` (never render a duplicate app sidebar)
 * - Managed Top Bar breadcrumbs & actions via `useNtrTopbar()`
 * - Arc UI primitives pre-exposed by the Core Shell via `@ntr-os/ui`
 * - Runtime Light/Dark theme inheritance via NTR-OS CSS custom properties
 */
const DevPreviewHost = import.meta.env.DEV
  ? React.lazy(() => import("./preview/PreviewHost.js"))
  : null;

export default function SystemApp({ path }: SystemAppProps) {
  if (import.meta.env.DEV && DevPreviewHost && (path === "/__preview" || path.startsWith("/__preview/"))) {
    return (
      <React.Suspense fallback={null}>
        <DevPreviewHost path={path} />
      </React.Suspense>
    );
  }
  return <StarterMainApp path={path} />;
}

function StarterMainApp({ path }: SystemAppProps) {
  const host = useNtrHost();
  const toast = useNtrToast();
  useNtrSystemStyles("acme-ntr-starter", STARTER_CSS);

  const client = useMemo(() => createClient(ItemService, host.transport), [host.transport]);

  const [items, setItems] = useState<Item[]>([]);
  const [nextCursor, setNextCursor] = useState<string>("");
  const [title, setTitle] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadItems = useCallback(
    async (cursor = "", append = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await client.listItems({ cursor, pageSize: 25 });
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setNextCursor(res.nextCursor ?? "");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load items");
      } finally {
        setLoading(false);
      }
    },
    [client],
  );

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const sidebarConfig = useMemo<NtrSidebarConfig>(
    () => ({
      sections: [
        {
          id: "starter-items",
          title: "Starter",
          items: [
            {
              id: "starter-all",
              kind: "link",
              label: "All items",
              path: "/starter",
              icon: "home",
              badge: items.length || undefined,
            },
          ],
        },
      ],
    }),
    [items.length],
  );
  useNtrSidebar(sidebarConfig);

  const topbarConfig = useMemo<NtrTopbarConfig>(
    () => ({
      breadcrumbs: [{ label: "All items" }],
      items: [
        {
          id: "refresh",
          kind: "button",
          label: "Refresh",
          icon: "refresh",
          disabled: loading,
          onClick: () => void loadItems(),
        },
      ],
    }),
    [loading, loadItems],
  );
  useNtrTopbar(topbarConfig);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await client.createItem({ title: trimmed });
      setTitle("");
      toast.success("Item created", trimmed);
      await loadItems();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not create item";
      setError(msg);
      toast.error("Create failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ntr-starter-root">
      <header className="ntr-starter-header">
        <div>
          <h1 className="ntr-starter-title">Starter items</h1>
          <p className="ntr-starter-subtitle">
            Persisted in PostgreSQL with atomic Transactional Outbox events over binary Connect-RPC.
            {host.principal?.displayName ? ` Signed in as ${host.principal.displayName}.` : ""} Route:{" "}
            <code className="ntr-starter-mono">{path || "/"}</code>
          </p>
        </div>
      </header>

      <form className="ntr-starter-form" onSubmit={(e) => void handleCreate(e)}>
        <div className="ntr-starter-form-grow">
          <NtrInput
            label="New item"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a new item title..."
          />
        </div>
        <NtrButton type="submit" variant="primary" disabled={submitting || !title.trim()}>
          {submitting ? "Saving..." : "Create item"}
        </NtrButton>
      </form>

      {error && (
        <NtrAlert tone="danger" title="Request failed">
          {error}
        </NtrAlert>
      )}

      <section className="ntr-starter-surface">
        {loading && items.length === 0 ? (
          <div style={{ padding: 20 }}>
            <NtrSkeleton lines={4} label="Loading starter items" />
          </div>
        ) : items.length === 0 ? (
          <div style={{ padding: 20 }}>
            <NtrEmptyState
              title="No items yet"
              description="Create your first item above to test binary Connect-RPC persistence and Outbox events."
            />
          </div>
        ) : (
          <ul className="ntr-starter-list">
            {items.map((item) => (
              <li key={item.id} className="ntr-starter-row">
                <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                  <span className="ntr-starter-row-title">{item.title}</span>
                  <code className="ntr-starter-mono">{item.id}</code>
                </div>
                <NtrBadge size="sm" tone="neutral">
                  {item.status}
                </NtrBadge>
              </li>
            ))}
          </ul>
        )}
      </section>

      {nextCursor && (
        <div>
          <NtrButton
            variant="secondary"
            size="sm"
            onClick={() => void loadItems(nextCursor, true)}
            disabled={loading}
          >
            Load more
          </NtrButton>
        </div>
      )}
    </div>
  );
}

import { useNtrWidget, useNtrWidgetQuery } from "@ntr-os/sdk";
import { NtrWidgetSurface, NtrWidgetHeader, NtrWidgetAction, NtrWidgetEmpty, NtrWidgetError, NtrWidgetLoading } from "@ntr-os/ui";

// Gallery previews must be static. Never read real data or invoke actions here.
export function StarterOverviewPreview() {
  return <NtrWidgetSurface><NtrWidgetHeader>Inventory</NtrWidgetHeader>Sample item</NtrWidgetSurface>;
}

export function StarterOverviewWidget() {
  const { transport, navigate } = useNtrHost();
  const { config, size, refresh, expanded, setExpanded } = useNtrWidget<{ limit?: number }>();
  const pageSize = expanded ? 20 : Math.min(config.limit ?? 3, size.height * 4);
  const { data, error, loading } = useNtrWidgetQuery(
    "inventory:" + pageSize,
    (signal) => createClient(ItemService, transport).listItems({ pageSize }, { signal }),
    { refreshMs: 60_000 },
  );
  return <NtrWidgetSurface>
    <NtrWidgetHeader>Inventory</NtrWidgetHeader>
    {loading ? <NtrWidgetLoading>…</NtrWidgetLoading> :
      error ? <NtrWidgetError><NtrWidgetAction onClick={refresh}>Retry</NtrWidgetAction></NtrWidgetError> :
      !data?.items.length ? <NtrWidgetEmpty>No items yet</NtrWidgetEmpty> :
      data.items.map(item => <NtrWidgetAction key={item.id} onClick={() => { setExpanded(false); navigate?.("/starter"); }}>{item.title}</NtrWidgetAction>)}
  </NtrWidgetSurface>;
}
