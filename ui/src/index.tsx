import React from "react";

export interface SystemAppProps {
  path: string;
}

/**
 * Default ESM micro-frontend entrypoint dynamically mounted by the NTR-OS Core Shell.
 * Use Arc UI Free components (or Arc UI Pro for Agence Gro first-party Systems) alongside @ntr-os/sdk.
 */
export default function SystemApp({ path }: SystemAppProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h2 style={{ margin: 0, fontSize: 18 }}>Starter System</h2>
      <p style={{ margin: 0, fontSize: 13, color: "var(--ntr-text-muted)" }}>
        Active sub-route: <code>{path}</code>
      </p>
    </div>
  );
}
