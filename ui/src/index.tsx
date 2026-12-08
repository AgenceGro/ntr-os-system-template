import React, { useCallback, useEffect, useState } from "react";

export interface SystemAppProps {
  path: string;
}

interface StarterItem {
  id: string;
  title: string;
  status: string;
  version?: string | number;
  createdAt?: string;
}

/**
 * Default ESM micro-frontend entrypoint dynamically mounted by the NTR-OS Core Shell.
 *
 * Uses same-origin Connect-RPC requests routed through ntr-gateway -> ntr-pdp -> your Go server.
 * When @ntr-os/sdk is installed from your instance registry, swap `fetch` for
 * `createClient(ItemService, createNtrTransport())` for strict binary Protobuf transport,
 * and wire `useNtrSidebar`, `useNtrToast`, and `useNtrConfirm` from `@ntr-os/sdk`.
 */
export default function SystemApp({ path }: SystemAppProps) {
  const [items, setItems] = useState<StarterItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string>("");
  const [title, setTitle] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadItems = useCallback(async (cursor = "", append = false) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch("/acme.ntr.starter.items.v1.ItemService/ListItems", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ cursor, pageSize: 25 }),
      });
      if (!resp.ok) {
        throw new Error(`ListItems failed (${resp.status})`);
      }
      const data = (await resp.json()) as { items?: StarterItem[]; nextCursor?: string };
      const fetched = data.items ?? [];
      setItems((prev) => (append ? [...prev, ...fetched] : fetched));
      setNextCursor(data.nextCursor ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load items");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const resp = await fetch("/acme.ntr.starter.items.v1.ItemService/CreateItem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ title: trimmed }),
      });
      if (!resp.ok) {
        throw new Error(`CreateItem failed (${resp.status})`);
      }
      setTitle("");
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create item");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSeed = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const resp = await fetch("/ntr.dev.v1.SeedService/Seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ profile: "minimal" }),
      });
      if (!resp.ok) {
        throw new Error(`Seed failed (${resp.status})`);
      }
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not seed items");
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
        color: "var(--text-primary, inherit)",
      }}
    >
      <header style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em" }}>
            Starter items
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: "var(--text-secondary, var(--ntr-text-muted))" }}>
            Persisted in PostgreSQL with atomic Transactional Outbox events. Route:{" "}
            <code style={{ fontSize: 13 }}>{path || "/"}</code>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSeed()}
          disabled={submitting}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: "1px solid var(--border-default, rgba(128,128,128,0.25))",
            background: "var(--bg-surface, transparent)",
            color: "var(--text-primary, inherit)",
            fontSize: 13,
            fontWeight: 500,
            cursor: submitting ? "default" : "pointer",
          }}
        >
          Seed sample items
        </button>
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
            border: "1px solid var(--border-default, rgba(128,128,128,0.28))",
            background: "var(--bg-surface, transparent)",
            color: "var(--text-primary, inherit)",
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
            background: "var(--accent, currentColor)",
            color: "var(--accent-fg, var(--bg-canvas, white))",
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
            border: "1px solid var(--border-danger, rgba(220,38,38,0.35))",
            background: "var(--bg-danger-subtle, rgba(220,38,38,0.08))",
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}

      <section
        style={{
          border: "1px solid var(--border-default, rgba(128,128,128,0.22))",
          borderRadius: 10,
          background: "var(--bg-surface, transparent)",
          overflow: "hidden",
        }}
      >
        {loading && items.length === 0 ? (
          <div style={{ padding: 24, fontSize: 14, color: "var(--text-secondary, var(--ntr-text-muted))" }}>
            Loading items...
          </div>
        ) : items.length === 0 ? (
          <div style={{ padding: 28, fontSize: 14, color: "var(--text-secondary, var(--ntr-text-muted))" }}>
            No items yet. Create one above or click Seed sample items.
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
                  <code style={{ fontSize: 12, color: "var(--text-muted, var(--ntr-text-muted))" }}>
                    {item.id}
                  </code>
                </div>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 500,
                    padding: "3px 8px",
                    borderRadius: 999,
                    border: "1px solid var(--border-default, rgba(128,128,128,0.24))",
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
              border: "1px solid var(--border-default, rgba(128,128,128,0.25))",
              background: "var(--bg-surface, transparent)",
              color: "var(--text-primary, inherit)",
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
