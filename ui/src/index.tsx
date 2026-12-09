import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@connectrpc/connect";
import { useNtrHost, useNtrSidebar, useNtrToast } from "@ntr-os/sdk";
import { ItemService, type Item } from "./gen/acme/ntr/starter/items/v1/items_pb.js";

export interface SystemAppProps {
  path: string;
}

/**
 * Default ESM micro-frontend entrypoint dynamically mounted by the NTR-OS Core Shell.
 *
 * Uses strict binary Protobuf Connect-RPC over the Shell's shared transport
 * (routed through ntr-gateway -> ntr-pdp -> your Go server) and wires the
 * Managed Main Menu via `useNtrSidebar()`.
 */
export default function SystemApp({ path }: SystemAppProps) {
  const host = useNtrHost();
  const toast = useNtrToast();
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

  const sidebarConfig = useMemo(
    () => ({
      sections: [
        {
          id: "starter-items",
          title: "Starter",
          items: [
            {
              id: "starter-all",
              kind: "link" as const,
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
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 20,
        maxWidth: 880,
        padding: "24px 28px",
        color: "var(--foreground, inherit)",
      }}
    >
      <header style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em" }}>
            Starter items
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: "var(--text-secondary, #71717a)" }}>
            Persisted in PostgreSQL with atomic Transactional Outbox events over binary Connect-RPC. Route:{" "}
            <code style={{ fontSize: 13 }}>{path || "/"}</code>
          </p>
        </div>
      </header>

      <form onSubmit={(e) => void handleCreate(e)} style={{ display: "flex", gap: 10 }}>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a new item title..."
          aria-label="Item title"
          style={{
            flex: 1,
            padding: "9px 12px",
            borderRadius: 8,
            border: "1px solid var(--border, rgba(128,128,128,0.28))",
            background: "var(--surface, transparent)",
            color: "var(--foreground, inherit)",
            fontSize: 14,
          }}
        />
        <button
          type="submit"
          disabled={submitting || !title.trim()}
          style={{
            padding: "9px 16px",
            borderRadius: 8,
            border: "1px solid transparent",
            background: "var(--accent, #2563eb)",
            color: "#ffffff",
            fontSize: 14,
            fontWeight: 500,
            cursor: submitting || !title.trim() ? "default" : "pointer",
            opacity: submitting || !title.trim() ? 0.6 : 1,
          }}
        >
          {submitting ? "Saving..." : "Create item"}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            border: "1px solid rgba(220,38,38,0.35)",
            background: "rgba(220,38,38,0.08)",
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}

      <section
        style={{
          border: "1px solid var(--border, rgba(128,128,128,0.22))",
          borderRadius: 10,
          background: "var(--surface, transparent)",
          overflow: "hidden",
        }}
      >
        {loading && items.length === 0 ? (
          <div style={{ padding: 24, fontSize: 14, color: "var(--text-secondary, #71717a)" }}>
            Loading items...
          </div>
        ) : items.length === 0 ? (
          <div style={{ padding: 28, fontSize: 14, color: "var(--text-secondary, #71717a)" }}>
            No items yet. Create one above.
          </div>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {items.map((item, idx) => (
              <li
                key={item.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "12px 16px",
                  borderTop: idx === 0 ? "none" : "1px solid var(--border-subtle, rgba(128,128,128,0.16))",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                  <span style={{ fontSize: 14, fontWeight: 500 }}>{item.title}</span>
                  <code style={{ fontSize: 12, color: "var(--text-secondary, #71717a)" }}>
                    {item.id}
                  </code>
                </div>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 500,
                    padding: "3px 8px",
                    borderRadius: 999,
                    border: "1px solid var(--border, rgba(128,128,128,0.24))",
                    color: "var(--text-secondary, inherit)",
                  }}
                >
                  {item.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {nextCursor && (
        <div>
          <button
            type="button"
            onClick={() => void loadItems(nextCursor, true)}
            disabled={loading}
            style={{
              padding: "8px 14px",
              borderRadius: 8,
              border: "1px solid var(--border, rgba(128,128,128,0.25))",
              background: "var(--surface, transparent)",
              color: "var(--foreground, inherit)",
              fontSize: 13,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Load more
          </button>
        </div>
      )}
    </div>
  );
}
