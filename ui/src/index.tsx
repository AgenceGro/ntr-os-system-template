import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@connectrpc/connect";
import {
  useNtrHost,
  useNtrSidebar,
  useNtrSystemStyles,
  useNtrTopbar,
  type NtrSidebarConfig,
  type NtrTopbarConfig,
} from "@ntr-os/sdk";
import {
  NtrAlert,
  NtrBadge,
  NtrButton,
  NtrCard,
  NtrSkeleton,
} from "@ntr-os/ui";
import { AppService, type GetInfoResponse } from "./gen/acme/ntr/starter/v1/app_pb.js";

export interface SystemAppProps {
  path: string;
}

const STARTER_CSS = `
.ntr-starter-root {
  display: grid;
  gap: 20px;
  max-width: 920px;
  padding: 24px 28px;
  color: var(--foreground);
  font-family: var(--font-body);
}
.ntr-starter-header {
  display: flex;
  align-items: center;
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
.ntr-starter-meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.ntr-starter-kv {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ntr-starter-label {
  font-size: var(--text-xs, 0.75rem);
  color: var(--text-muted);
}
.ntr-starter-mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: var(--text-xs, 0.75rem);
  color: var(--foreground);
  word-break: break-all;
}
`;

/**
 * Default ESM micro-frontend entrypoint dynamically mounted by the NTR-OS Core Shell.
 *
 * Demonstrates canonical NTR-OS patterns without creating placeholder database tables:
 * - Binary Protobuf Connect-RPC over the Shell's shared transport (ntr-gateway -> ntr-pdp -> 127.0.0.1:9090)
 * - Managed Main Menu sidebar via `useNtrSidebar()` (never render a duplicate app sidebar)
 * - Managed Top Bar breadcrumbs & actions via `useNtrTopbar()`
 * - Arc UI primitives pre-exposed by the Core Shell via `@ntr-os/ui`
 * - Runtime Light/Dark theme inheritance via NTR-OS CSS custom properties
 */
export default function SystemApp({ path }: SystemAppProps) {
  const host = useNtrHost();
  useNtrSystemStyles("acme-ntr-starter", STARTER_CSS);

  const client = useMemo(() => createClient(AppService, host.transport), [host.transport]);

  const [info, setInfo] = useState<GetInfoResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadInfo = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await client.getInfo({});
      setInfo(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach System backend");
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void loadInfo();
  }, [loadInfo]);

  const sidebarConfig = useMemo<NtrSidebarConfig>(
    () => ({
      sections: [
        {
          id: "starter-nav",
          title: "Starter",
          items: [
            {
              id: "starter-overview",
              kind: "link",
              label: "Overview",
              path: "/starter",
              icon: "home",
            },
          ],
        },
      ],
    }),
    [],
  );
  useNtrSidebar(sidebarConfig);

  const topbarConfig = useMemo<NtrTopbarConfig>(
    () => ({
      breadcrumbs: [{ label: "Overview" }],
      items: [
        {
          id: "refresh",
          kind: "button",
          label: "Refresh",
          icon: "refresh",
          loading,
          onClick: () => void loadInfo(),
        },
      ],
    }),
    [loading, loadInfo],
  );
  useNtrTopbar(topbarConfig);

  return (
    <div className="ntr-starter-root" data-subpath={path}>
      <div className="ntr-starter-header">
        <div>
          <h1 className="ntr-starter-title">Starter System</h1>
          <p className="ntr-starter-subtitle">
            Clean NTR-OS System canvas ready for your domain schema, Connect-RPC services, and Arc views.
          </p>
        </div>
        <NtrButton variant="secondary" size="sm" loading={loading} onClick={() => void loadInfo()}>
          Refresh
        </NtrButton>
      </div>

      {error && (
        <NtrAlert tone="danger" title="Backend connection error">
          {error}
        </NtrAlert>
      )}

      <NtrCard title="System status">
        {loading && !info ? (
          <NtrSkeleton lines={3} label="Checking System backend" />
        ) : (
          <div className="ntr-starter-meta">
            <div className="ntr-starter-kv">
              <span className="ntr-starter-label">System ID</span>
              <span className="ntr-starter-mono">{info?.systemId || "acme.internal/ntr/starter"}</span>
            </div>
            <div className="ntr-starter-kv">
              <span className="ntr-starter-label">PostgreSQL</span>
              <div>
                <NtrBadge tone={info?.databaseConnected ? "success" : "neutral"} size="sm">
                  {info?.databaseConnected ? "Connected" : "No DATABASE_URL"}
                </NtrBadge>
              </div>
            </div>
            <div className="ntr-starter-kv">
              <span className="ntr-starter-label">Next step</span>
              <span className="ntr-starter-mono">migrations/0001_init.sql</span>
            </div>
          </div>
        )}
      </NtrCard>
    </div>
  );
}
