# Visual Verification & DOM Geometry Audit Playbook

Never rely on "the JSX looks right" or `tsc`/`vite build` alone. Whenever a local dev server (`make dev` or `ui` preview) and a browser/Playwright tool are available, run this **3-part visual verification loop** before accepting UI work.

---

## CRITICAL RULE: Always Capture Screenshots in Reduced Motion Mode

Arc UI and NTR-OS Core Shell make extensive use of spring transitions, opacity fades, and entrance blurs (`motion/react`). Taking a screenshot with motion enabled frequently captures half-faded or blurry mid-transition frames.

**ALWAYS enforce reduced motion + disabled animations + loaded fonts before every screenshot:**
- **Playwright (JS/TS):**
  ```ts
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  // Or on an existing page:
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "...", animations: "disabled" });
  ```
- **Chrome DevTools / Browser MCP:**
  - Set `prefers-reduced-motion: reduce` via media emulation (or inject `*, *::before, *::after { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; }` into the audit session) and wait for `document.fonts.ready` + network idle before capturing.

---

## Step 1: Static Anti-Slop Sweep (Always Run)

Run this quick grep over modified UI files (`ui/src/**`) and fix any unintended hits before opening the browser:

```bash
# 1. Raw HTML form controls (prefer @ntr-os/ui NtrButton, NtrInput, NtrSelect, NtrCombobox)
grep -rnE "<(input|select|textarea)\b" ui/src/

# 2. Hardcoded light/dark hex backgrounds or text colors (use var(--surface), var(--foreground), etc.)
grep -rnE "#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b" ui/src/

# 3. Arbitrary non-4px pixel spacing tweaks (13px, 15px, 17px, 19px, 21px, 22px, 23px, 25px)
grep -rnE "(padding|margin|gap)[^;]*\b(13|15|17|19|21|22|23|25)px\b" ui/src/
```

---

## Step 2: DOM Geometry Audit Snippet (Run in Browser / Playwright)

Evaluate this self-contained function inside the active page to detect misaligned neighboring controls, mismatched heights, unequal grid cards, horizontal overflow, and duplicate primary CTAs with pixel accuracy:

```js
(() => {
  const issues = [];
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && parseFloat(s.opacity) > 0;
  };

  // 1. Horizontal overflow check
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) {
    issues.push({
      kind: "horizontal-overflow",
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    });
  }

  // 2. Sibling interactive control height & vertical-center parity within same horizontal row
  const controlSelector = 'button, input:not([type="hidden"]), select, [role="combobox"], [role="tab"]';
  const parents = new Set(
    Array.from(document.querySelectorAll(controlSelector))
      .filter(vis)
      .map((el) => el.parentElement)
      .filter(Boolean),
  );
  for (const parent of parents) {
    const controls = Array.from(parent.children).filter((el) => el.matches(controlSelector) && vis(el));
    if (controls.length < 2) continue;
    // Group controls that sit on the same horizontal row (vertical centers within 16px)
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
      const heights = row.items.map((x) => Math.round(x.r.height));
      const centers = row.items.map((x) => Math.round(x.cy));
      const dH = Math.max(...heights) - Math.min(...heights);
      const dY = Math.max(...centers) - Math.min(...centers);
      if (dH > 1 || dY > 2) {
        issues.push({
          kind: "sibling-control-misalignment",
          parentClass: parent.className || parent.tagName,
          heightDeltaPx: dH,
          verticalCenterDeltaPx: dY,
          items: row.items.map((x) => ({
            tag: x.el.tagName,
            text: (x.el.textContent || x.el.getAttribute("aria-label") || "").trim().slice(0, 32),
            height: Math.round(x.r.height),
            centerY: Math.round(x.cy),
          })),
        });
      }
    }
  }

  // 3. Equal-height sibling cards in CSS Grid rows
  for (const grid of document.querySelectorAll("*")) {
    if (!vis(grid)) continue;
    if (getComputedStyle(grid).display !== "grid") continue;
    const cards = Array.from(grid.children).filter((el) => vis(el) && el.getBoundingClientRect().height >= 64);
    if (cards.length < 2) continue;
    const byTop = new Map();
    for (const c of cards) {
      const r = c.getBoundingClientRect();
      const topBucket = Math.round(r.top / 4) * 4;
      const list = byTop.get(topBucket) || [];
      list.push({ c, h: Math.round(r.height) });
      byTop.set(topBucket, list);
    }
    for (const [, rowCards] of byTop.entries()) {
      if (rowCards.length < 2) continue;
      const hs = rowCards.map((x) => x.h);
      const dH = Math.max(...hs) - Math.min(...hs);
      if (dH > 2) {
        issues.push({
          kind: "grid-row-height-mismatch",
          gridClass: grid.className || grid.tagName,
          heights: hs,
          heightDeltaPx: dH,
        });
      }
    }
  }

  return { ok: issues.length === 0, issueCount: issues.length, issues };
})();
```

---

## Step 3: Capture Full-Page + Cropped Section Screenshots & Visually Inspect

### Option A — Agent Has Built-In Browser / Playwright MCP / Chrome DevTools MCP
1. Enable **`prefers-reduced-motion: reduce`** before navigating or capturing.
2. Navigate to the target view on `make dev` (`http://localhost:8080/systems/<slug>/...`).
3. Run the Step 2 DOM Geometry Audit script and note any issues.
4. Capture **full-page screenshots** at:
   - Desktop `1440×900` (Light + Dark)
   - Narrow `768×900` or `390×844`
   - French locale (`fr`) if localized (to expose longer-copy wrapping/clipping)
5. Capture **zoomed-in cropped screenshots** of every specific region you built or modified (toolbar, filter bar, form row, card grid, modal, inspector rail).
6. **Open and visually inspect every PNG** against the rubric below.

### Option B — Terminal-Only Agent (Headless Playwright One-Shot Script)
When no browser MCP is attached, run a temporary Node/Playwright script that writes full-page + section-cropped PNGs into `/tmp/ntr-ui-verify/` (always with `reducedMotion: "reduce"` and `animations: "disabled"`), prints the DOM Geometry Audit JSON, and **read every PNG with your image-reading tool** (`Read` / `read_file`) to inspect them visually:

```js
// /tmp/ntr-ui-verify/capture.mjs (delete /tmp/ntr-ui-verify when finished!)
import { chromium } from "playwright";
import fs from "node:fs";

const url = process.argv[2] || "http://localhost:8080";
const selectors = process.argv.slice(3); // e.g. ".sys-control-row" ".sys-grid-12"
fs.mkdirSync("/tmp/ntr-ui-verify", { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const page = await context.newPage();
await page.goto(url, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);

await page.screenshot({
  path: "/tmp/ntr-ui-verify/full-1440.png",
  fullPage: true,
  animations: "disabled",
});

for (let i = 0; i < selectors.length; i++) {
  const loc = page.locator(selectors[i]).first();
  if (await loc.isVisible().catch(() => false)) {
    await loc.screenshot({
      path: `/tmp/ntr-ui-verify/section-${i}.png`,
      animations: "disabled",
    });
  }
}

await page.setViewportSize({ width: 768, height: 900 });
await page.screenshot({
  path: "/tmp/ntr-ui-verify/full-768.png",
  fullPage: true,
  animations: "disabled",
});

await browser.close();
```

Always clean up `/tmp/ntr-ui-verify` after inspection — never commit verification screenshots into the repository.

---

## Step 4: Visual Self-Inspection Rubric (Fix-and-Re-Capture Loop)

Look directly at every captured full-page and cropped screenshot and verify all 6 points. If **any** fails, fix the code, **re-capture the affected screenshot** (still in reduced-motion mode), and re-inspect (up to 3 iterations):

- [ ] **Clear flow (1-second squint test):** Immediate primary focal point, natural top-left → bottom-right reading flow, and at most **one** `variant="primary"` CTA visible.
- [ ] **Horizontal row parity:** Neighboring buttons, inputs, selects, search fields, and chips have identical heights (`Δ ≤ 1px`) and sit on the exact same vertical center axis (`Δ ≤ 2px`).
- [ ] **Aligned grid rails:** Left and right outer edges of headers, filter bars, KPI strips, and content grids line up vertically; sibling cards in the same row have matching top and bottom edges.
- [ ] **Zero clipping or overflow:** No truncated/wrapped button labels (especially in French), no cut-off dropdowns, no unintended horizontal scrollbars, no overlapping elements.
- [ ] **Theme & contrast parity:** Crisp contrast and surface hierarchy in both **Light** and **Dark** themes; zero hardcoded light boxes leaking into Dark mode.
- [ ] **Clean visual restraint:** No nested card-inside-card border clutter, no duplicate sidebar/topbar chrome, no raw `principal:...` strings, and no fake-zero loading flashes.
