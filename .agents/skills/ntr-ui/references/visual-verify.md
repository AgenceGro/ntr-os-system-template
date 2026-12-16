# Visual Verification & DOM Geometry Audit Playbook

Never rely on "the JSX looks right" or `tsc`/`vite build` alone. Always verify UI changes visually against the **real, populated local NTR-OS instance (`http://localhost:8080`)** with hot-reloaded frontend code (see `.agents/skills/ntr-dev/SKILL.md`).

---

## CRITICAL RULE: Always Capture Screenshots in Reduced Motion Mode

Arc UI and NTR-OS Core Shell use spring transitions, opacity fades, and entrance blurs (`motion/react`). Capturing a screenshot with motion enabled frequently catches half-faded or blurry mid-transition frames.

**ALWAYS enforce reduced motion + disabled animations + loaded fonts before every screenshot:**
- **Autonomous (`pnpm ui:audit`):** Automatically sets native CDP `Emulation.setEmulatedMedia` (`prefers-reduced-motion: reduce`), injects a transition kill-switch, and awaits `document.fonts.ready`.
- **Interactive Browser / Chrome DevTools MCP:** Emulate `prefers-reduced-motion: reduce` (or inject `*, *::before, *::after { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; }`) and await `document.fonts.ready` before taking verification screenshots.

---

## Gate 1: Static Anti-Slop Sweep (Always Run)

Run this quick grep over modified UI files (`ui/src/**` or `ui/shell/src/**`) and fix unintended hits before verifying in the browser:

```bash
# 1. Raw HTML form controls (prefer @ntr-os/ui NtrButton, NtrInput, NtrSelect, NtrCombobox)
grep -rnE "<(input|select|textarea)\b" ui/src/

# 2. Hardcoded light/dark hex backgrounds or text colors (use var(--surface), var(--foreground), etc.)
grep -rnE "#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b" ui/src/

# 3. Arbitrary non-4px pixel spacing tweaks (13px, 15px, 17px, 19px, 21px, 22px, 23px, 25px)
grep -rnE "(padding|margin|gap)[^;]*\b(13|15|17|19|21|22|23|25)px\b" ui/src/
```

---

## Gate 2: Real-Page Verification Modes

Unless the developer already stated their preference, **ask upfront** which mode they want:

### Mode 1 — Autonomous Headless Audit (`pnpm ui:audit`, Zero Extra Deps)
Ensure local NTR-OS is running and your frontend is hot-attached (`ntr-dev`), then run:

```bash
# Core Shell route or /@ntr-ui / /@ntr-ui/lab:
pnpm --filter @ntr-os/shell ui:audit /admin/iam --themes=light,dark --widths=1440,680 --strict
pnpm --filter @ntr-os/shell ui:audit /@ntr-ui/lab --themes=light,dark --widths=1440,680 --strict

# System route (from inside a System repo):
(cd ui && pnpm ui:audit /notes --themes=light,dark --widths=1440,680,390 --strict)

# Test as a different seeded persona (e.g., external guest):
(cd ui && pnpm ui:audit /notes --email=guest@acme.test --themes=light,dark --widths=1440 --strict)
```

Open and visually inspect **every** printed PNG in `/tmp/ntr-ui-audit/` using your image-reading tool against the Gate 3 rubric, fix any defects (HMR updates live!), re-run until clean, and delete `/tmp/ntr-ui-audit/` before finishing.

### Mode 2 — Interactive: Integrated Browser (Default for Interactive Mode)
1. Ensure local NTR-OS is running and attach Vite HMR (`ntr dev attach .` for Core Shell, or `ntr dev attach . --ui-only` / `ntr dev attach .` for a System).
2. Open **`http://localhost:8080/_ntr/dev/login?next=<route>`** in the integrated browser (`browser` subagent).
3. Iterate live with the user using instant Vite HMR and the integrated browser's point-and-click-and-comment workflow.
4. Run the inline DOM Geometry Audit snippet below whenever validating alignment or responsiveness.

### Mode 3 — Interactive: Real Chrome (`chrome-devtools` MCP)
1. Ensure local NTR-OS is running and attach Vite HMR (`ntr-dev`).
2. Open or navigate to **`http://localhost:8080/_ntr/dev/login?next=<route>`** in real Chrome via `chrome-devtools` MCP (`new_page` / `navigate_page`).
3. Use `evaluate_script` to run the DOM Geometry Audit snippet, `take_screenshot` to visually inspect, and `get_devtools_comments` (see `inspect-in-devtools` skill) to collaborate via Chrome DevTools comments.

---

## Inline DOM Geometry Audit Snippet (For Interactive Browser / Chrome DevTools)

Evaluate this self-contained function on any live `http://localhost:8080` page:

```js
(() => {
  const issues = [];
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && parseFloat(s.opacity) > 0;
  };

  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) {
    issues.push({
      kind: "horizontal-overflow",
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    });
  }

  const controlSel = 'button, input:not([type="hidden"]), select, [role="combobox"], [role="tab"]';
  const parents = new Set(Array.from(document.querySelectorAll(controlSel)).filter(vis).map((el) => el.parentElement).filter(Boolean));
  for (const parent of parents) {
    const controls = Array.from(parent.children).filter((el) => el.matches(controlSel) && vis(el));
    if (controls.length < 2) continue;
    const rows = [];
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      const cy = r.top + r.height / 2;
      const row = rows.find((g) => Math.abs(g.cy - cy) < 16);
      if (row) row.items.push({ el, r, cy });
      else rows.push({ cy, items: [{ el, r, cy }] });
    }
    for (const row of rows) {
      if (row.items.length < 2) continue;
      const hs = row.items.map((x) => Math.round(x.r.height));
      const cys = row.items.map((x) => Math.round(x.cy));
      const dH = Math.max(...hs) - Math.min(...hs);
      const dY = Math.max(...cys) - Math.min(...cys);
      if (dH > 1 || dY > 2) {
        issues.push({
          kind: "sibling-control-misalignment",
          parentClass: String(parent.className || parent.tagName).slice(0, 60),
          heightDeltaPx: dH,
          verticalCenterDeltaPx: dY,
          items: row.items.map((x) => ({
            tag: x.el.tagName,
            text: (x.el.textContent || x.el.getAttribute("aria-label") || "").trim().slice(0, 28),
            height: Math.round(x.r.height),
          })),
        });
      }
    }
  }

  for (const grid of document.querySelectorAll("*")) {
    if (!vis(grid) || getComputedStyle(grid).display !== "grid") continue;
    const cards = Array.from(grid.children).filter((el) => vis(el) && el.getBoundingClientRect().height >= 64);
    if (cards.length < 2) continue;
    const byTop = new Map();
    for (const c of cards) {
      const r = c.getBoundingClientRect();
      const bucket = Math.round(r.top / 4) * 4;
      const list = byTop.get(bucket) || [];
      list.push(Math.round(r.height));
      byTop.set(bucket, list);
    }
    for (const [, hs] of byTop.entries()) {
      if (hs.length < 2) continue;
      const dH = Math.max(...hs) - Math.min(...hs);
      if (dH > 2) {
        issues.push({
          kind: "grid-row-height-mismatch",
          gridClass: String(grid.className || grid.tagName).slice(0, 60),
          heights: hs,
          heightDeltaPx: dH,
        });
      }
    }
  }

  for (const img of document.querySelectorAll("img")) {
    if (!vis(img)) continue;
    if (!img.complete || img.naturalWidth === 0) {
      issues.push({ kind: "broken-image", src: img.getAttribute("src") || "" });
    }
  }

  return { ok: issues.length === 0, issueCount: issues.length, issues };
})();
```

---

## Gate 3: Visual Self-Inspection Rubric (Fix-and-Re-Verify Loop)

Look directly at every captured screenshot (or live view) and verify all 6 points. If **any** fails, fix the code, re-capture (still in reduced-motion mode), and re-inspect (up to 3 tight iterations):

- [ ] **Clear flow (1-second squint test):** Immediate primary focal point, natural top-left → bottom-right reading flow, and at most **one** `variant="primary"` CTA visible.
- [ ] **Horizontal row parity:** Neighboring buttons, inputs, selects, search fields, and chips have identical heights (`Δ ≤ 1px`) and sit on the exact same vertical center axis (`Δ ≤ 2px`).
- [ ] **Aligned grid rails:** Left and right outer edges of headers, filter bars, KPI strips, and content grids line up vertically; sibling cards in the same row have matching top and bottom edges.
- [ ] **Zero clipping or overflow:** No truncated/wrapped button labels (especially in French), no cut-off dropdowns, no unintended horizontal scrollbars, no overlapping elements.
- [ ] **Theme & contrast parity:** Crisp contrast and surface hierarchy in both **Light** and **Dark** themes; zero hardcoded light boxes leaking into Dark mode.
- [ ] **Clean visual restraint:** No nested card-inside-card border clutter, no duplicate sidebar/topbar chrome, no raw `principal:...` strings, and no fake-zero loading flashes.
