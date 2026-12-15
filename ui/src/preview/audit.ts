export interface PreviewAuditIssue {
  kind:
    | "horizontal-overflow"
    | "sibling-control-misalignment"
    | "grid-row-height-mismatch";
  stateId?: string;
  detail: Record<string, unknown>;
}

export interface PreviewStateRect {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PreviewAuditReport {
  ok: boolean;
  issueCount: number;
  issues: PreviewAuditIssue[];
  states: PreviewStateRect[];
}

function isVisible(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  const s = getComputedStyle(el);
  return s.visibility !== "hidden" && s.display !== "none" && parseFloat(s.opacity) > 0;
}

function findStateId(el: Element): string | undefined {
  return el.closest<HTMLElement>("[data-preview-state]")?.dataset.previewState;
}

const INTERACTIVE_CONTROL_SELECTOR =
  'button, input:not([type="hidden"]), select, [role="combobox"], [role="tab"]';

/**
 * Runs the NTR-UI pixel-math geometry audit over the preview canvas:
 * 1. Horizontal overflow (scrollWidth > clientWidth)
 * 2. Sibling interactive control height parity (<= 1px) & vertical center parity (<= 2px)
 * 3. Equal-height sibling cards in CSS Grid rows (<= 2px)
 */
export function runPreviewGeometryAudit(root: ParentNode = document): PreviewAuditReport {
  const issues: PreviewAuditIssue[] = [];
  const canvas =
    (root instanceof Document ? root.querySelector<HTMLElement>("[data-preview-canvas]") : null) ??
    (root instanceof HTMLElement ? root : document.body);

  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) {
    issues.push({
      kind: "horizontal-overflow",
      detail: {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      },
    });
  }

  const parents = new Set<HTMLElement>();
  for (const el of Array.from(canvas.querySelectorAll<HTMLElement>(INTERACTIVE_CONTROL_SELECTOR)).filter(isVisible)) {
    if (el.parentElement) parents.add(el.parentElement);
  }
  for (const parent of parents) {
    const controls = Array.from(parent.children).filter(
      (child): child is HTMLElement => child.matches(INTERACTIVE_CONTROL_SELECTOR) && isVisible(child),
    );
    if (controls.length < 2) continue;
    const rows: Array<{ cy: number; items: Array<{ el: HTMLElement; r: DOMRect; cy: number }> }> = [];
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      const cy = r.top + r.height / 2;
      const row = rows.find((g) => Math.abs(g.cy - cy) < 16);
      if (row) row.items.push({ el, r, cy });
      else rows.push({ cy, items: [{ el, r, cy }] });
    }
    for (const row of rows) {
      if (row.items.length < 2) continue;
      const heights = row.items.map((x) => Math.round(x.r.height));
      const centers = row.items.map((x) => Math.round(x.cy));
      const dH = Math.max(...heights) - Math.min(...heights);
      const dY = Math.max(...centers) - Math.min(...centers);
      if (dH > 1 || dY > 2) {
        issues.push({
          kind: "sibling-control-misalignment",
          stateId: findStateId(parent),
          detail: {
            parentClass: parent.className || parent.tagName,
            heightDeltaPx: dH,
            verticalCenterDeltaPx: dY,
            items: row.items.map((x) => ({
              tag: x.el.tagName,
              text: (x.el.textContent || x.el.getAttribute("aria-label") || "").trim().slice(0, 28),
              height: Math.round(x.r.height),
              centerY: Math.round(x.cy),
            })),
          },
        });
      }
    }
  }

  for (const grid of Array.from(canvas.querySelectorAll<HTMLElement>("*")).filter(isVisible)) {
    if (getComputedStyle(grid).display !== "grid") continue;
    const cards = Array.from(grid.children).filter(
      (el): el is HTMLElement => isVisible(el) && el.getBoundingClientRect().height >= 64,
    );
    if (cards.length < 2) continue;
    const byTop = new Map<number, number[]>();
    for (const c of cards) {
      const r = c.getBoundingClientRect();
      const bucket = Math.round(r.top / 4) * 4;
      const list = byTop.get(bucket) ?? [];
      list.push(Math.round(r.height));
      byTop.set(bucket, list);
    }
    for (const hs of byTop.values()) {
      if (hs.length < 2) continue;
      const dH = Math.max(...hs) - Math.min(...hs);
      if (dH > 2) {
        issues.push({
          kind: "grid-row-height-mismatch",
          stateId: findStateId(grid),
          detail: {
            gridClass: grid.className || grid.tagName,
            heights: hs,
            heightDeltaPx: dH,
          },
        });
      }
    }
  }

  const states: PreviewStateRect[] = Array.from(
    canvas.querySelectorAll<HTMLElement>("[data-preview-state]"),
  )
    .filter(isVisible)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return {
        id: el.dataset.previewState || "state",
        label: el.dataset.previewLabel || el.dataset.previewState || "state",
        x: Math.max(0, Math.floor(r.left + window.scrollX)),
        y: Math.max(0, Math.floor(r.top + window.scrollY)),
        width: Math.ceil(r.width),
        height: Math.ceil(r.height),
      };
    });

  return {
    ok: issues.length === 0,
    issueCount: issues.length,
    issues,
    states,
  };
}
