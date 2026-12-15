import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNtrSystemStyles, useNtrTopbar } from "@ntr-os/sdk";
import { NtrBadge, NtrButton } from "@ntr-os/ui";
import { runPreviewGeometryAudit, type PreviewAuditReport } from "./audit.js";
import type { NtrPreviewModule, NtrPreviewSpec } from "./types.js";

// Auto-discover every colocated `*.preview.tsx` file in `ui/src/**` (dev-only; tree-shaken in production).
const PREVIEW_LOADERS = import.meta.glob<NtrPreviewModule>("../**/*.preview.tsx");

const PREVIEW_CSS = `
:root[data-ntr-reduce-motion="true"] *,
:root[data-ntr-reduce-motion="true"] *::before,
:root[data-ntr-reduce-motion="true"] *::after {
  animation-duration: 0.001ms !important;
  animation-iteration-count: 1 !important;
  transition-duration: 0.001ms !important;
  scroll-behavior: auto !important;
}
.ntr-sys-preview-shell {
  display: flex;
  min-height: 100%;
  color: var(--foreground);
  font-family: var(--font-body);
}
.ntr-sys-preview-sidebar {
  width: 220px;
  flex-shrink: 0;
  border-right: 1px solid var(--border-subtle, var(--border));
  padding: 16px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ntr-sys-preview-nav-item {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  height: 32px;
  padding: 0 8px;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  text-align: left;
}
.ntr-sys-preview-nav-item:hover {
  background: var(--surface-muted);
  color: var(--foreground);
}
.ntr-sys-preview-nav-item.is-active {
  background: color-mix(in oklab, var(--accent) 13%, var(--surface));
  color: var(--foreground);
}
.ntr-sys-preview-main {
  flex: 1;
  min-width: 0;
  padding: 20px 24px 64px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.ntr-sys-preview-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-subtle, var(--border));
}
.ntr-sys-preview-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ntr-sys-preview-state {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ntr-sys-preview-state-title {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--text-muted);
}
.ntr-sys-preview-frame {
  border: 1px solid var(--border);
  border-radius: var(--radius-surface, 14px);
  background: var(--surface);
  overflow: hidden;
}
`;

declare global {
  interface Window {
    __NTR_AUDIT__?: () => PreviewAuditReport;
    __NTR_PREVIEW_READY__?: boolean;
    __NTR_PREVIEW_INDEX__?: string[];
  }
}

export function PreviewHost({ path }: { path: string }) {
  useNtrSystemStyles("ntr-dev-preview", PREVIEW_CSS);

  const initialParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const routeSlug = path.replace(/^\/__preview\/?/, "").split("/")[0]?.trim().toLowerCase() || "";
  const requestedSlug = (initialParams.get("preview") || routeSlug).trim().toLowerCase();
  const requestedState = (initialParams.get("state") || "").trim();
  const hideChrome = initialParams.get("chrome") === "0";

  const [specs, setSpecs] = useState<NtrPreviewSpec[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(requestedSlug);
  const [theme, setTheme] = useState<"light" | "dark">(
    initialParams.get("theme") === "dark"
      ? "dark"
      : document.documentElement.getAttribute("data-theme") === "dark"
        ? "dark"
        : "light",
  );
  const [locale, setLocale] = useState<"en" | "fr">(
    initialParams.get("locale") === "fr" ? "fr" : "en",
  );
  const [reduceMotion, setReduceMotion] = useState<boolean>(
    initialParams.get("motion") === "reduce" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  const [auditReport, setAuditReport] = useState<PreviewAuditReport | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded: NtrPreviewSpec[] = [];
      for (const [filePath, loader] of Object.entries(PREVIEW_LOADERS)) {
        try {
          const mod = await loader();
          const spec = mod.preview ?? mod.default;
          if (spec) loaded.push(spec);
        } catch (err) {
          console.error(`[PreviewHost] Failed to load ${filePath}:`, err);
        }
      }
      loaded.sort((a, b) => a.id.localeCompare(b.id));
      if (cancelled) return;
      setSpecs(loaded);
      window.__NTR_PREVIEW_INDEX__ = loaded.map((s) => s.id);
      setActiveId((prev) => {
        if (prev && loaded.some((s) => s.id === prev)) return prev;
        return loaded[0]?.id ?? "";
      });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-ntr-reduce-motion", reduceMotion ? "true" : "false");
    return () => {
      document.documentElement.removeAttribute("data-ntr-reduce-motion");
    };
  }, [reduceMotion]);

  const activeSpec = useMemo(
    () => specs.find((s) => s.id === activeId) ?? specs[0] ?? null,
    [specs, activeId],
  );

  useNtrTopbar(
    useMemo(
      () => ({
        breadcrumbs: [{ label: "Preview" }, ...(activeSpec ? [{ label: activeSpec.title }] : [])],
      }),
      [activeSpec],
    ),
  );

  const visibleStates = useMemo(() => {
    if (!activeSpec) return [];
    if (!requestedState) return activeSpec.states;
    const match = activeSpec.states.filter((st) => st.id === requestedState);
    return match.length > 0 ? match : activeSpec.states;
  }, [activeSpec, requestedState]);

  const runAudit = useCallback(() => {
    const report = runPreviewGeometryAudit(document);
    setAuditReport(report);
    return report;
  }, []);

  useEffect(() => {
    window.__NTR_AUDIT__ = runAudit;
    if (loading || !activeSpec) {
      window.__NTR_PREVIEW_READY__ = false;
      return;
    }
    let cancelled = false;
    window.__NTR_PREVIEW_READY__ = false;
    (async () => {
      if (document.fonts?.ready) await document.fonts.ready;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (cancelled) return;
          runAudit();
          window.__NTR_PREVIEW_READY__ = true;
        });
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, activeSpec, theme, locale, reduceMotion, requestedState, runAudit]);

  const ctx = useMemo(() => ({ theme, locale, reduceMotion }), [theme, locale, reduceMotion]);

  return (
    <div className="ntr-sys-preview-shell">
      {!hideChrome && specs.length > 1 && (
        <aside className="ntr-sys-preview-sidebar" aria-label="Preview fixtures">
          {specs.map((spec) => (
            <button
              key={spec.id}
              type="button"
              className={`ntr-sys-preview-nav-item${activeSpec?.id === spec.id ? " is-active" : ""}`}
              onClick={() => setActiveId(spec.id)}
            >
              <span>{spec.title}</span>
              <span>{spec.states.length}</span>
            </button>
          ))}
        </aside>
      )}
      <div className="ntr-sys-preview-main" data-preview-canvas="true">
        {!hideChrome && (
          <div className="ntr-sys-preview-bar">
            <div>
              <strong style={{ fontSize: 16 }}>{activeSpec?.title || "Dev Preview"}</strong>
              {activeSpec?.description && (
                <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2 }}>
                  {activeSpec.description}
                </div>
              )}
            </div>
            <div className="ntr-sys-preview-controls">
              {auditReport && (
                <NtrBadge size="md" tone={auditReport.ok ? "success" : "danger"} pill outline>
                  {auditReport.ok ? "Geometry OK" : `${auditReport.issueCount} issue(s)`}
                </NtrBadge>
              )}
              <NtrButton size="sm" variant="secondary" onClick={() => setReduceMotion((v) => !v)}>
                {reduceMotion ? "Reduced motion" : "Live motion"}
              </NtrButton>
              <NtrButton size="sm" variant="secondary" onClick={() => setLocale((l) => (l === "en" ? "fr" : "en"))}>
                {locale.toUpperCase()}
              </NtrButton>
              <NtrButton size="sm" variant="secondary" onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}>
                {theme === "dark" ? "Dark" : "Light"}
              </NtrButton>
            </div>
          </div>
        )}

        {loading ? (
          <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>Loading preview fixtures…</div>
        ) : !activeSpec ? (
          <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>
            No <code>*.preview.tsx</code> fixtures found under <code>ui/src/</code>.
          </div>
        ) : (
          visibleStates.map((st) => (
            <section
              key={st.id}
              className="ntr-sys-preview-state"
              data-preview-state={st.id}
              data-preview-label={st.label}
              style={st.width ? { maxWidth: st.width } : undefined}
            >
              <div className="ntr-sys-preview-state-title">
                {st.label}
                {st.description ? ` — ${st.description}` : ""}
              </div>
              <div className="ntr-sys-preview-frame">{st.render(ctx)}</div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}

export default PreviewHost;
