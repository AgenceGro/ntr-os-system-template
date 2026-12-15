---
name: ntr-ui
description: NTR-UI — First-party NTR-OS spatial architecture, component-reuse, theming, motion, accessibility, and visual-verification workflow for NTR-OS Systems. Always read and apply automatically when building, redesigning, polishing, or auditing React UI inside an NTR-OS System. Transparently delegates to /arc-pro and Arc MCP when available.
---

# NTR-UI — Spatial, Component & Visual Engineering Skill

Use this workflow **automatically** whenever creating, redesigning, polishing, or auditing React UI inside an NTR-OS System. Its goal is to eliminate "LLM UI drift" — aimless layouts, misaligned neighboring controls, mismatched heights, ad-hoc flex soup, and reinvented components — and to verify every UI change **visually with real screenshots**.

---

## 1. Primitive Reuse & Transparent `/arc-pro` Escalation (Zero Component Recreation)

Before writing a single line of JSX, follow this strict **3-tier primitive lookup**:

### Tier 1 — `@ntr-os/ui` First (Zero Bundle Cost)
Always inspect `ui/src/ntr-env.d.ts` and reuse the **60+ Arc primitives and Pro-grade components pre-exposed by the NTR-OS Core Shell** via `@ntr-os/ui`:
- **Actions & Menus:** `NtrButton`, `NtrDropdownMenu`, `NtrCopyButton`, `NtrConfirmPopover`
- **Inputs & Pickers:** `NtrInput`, `NtrSearchField`, `NtrSelect`, `NtrCombobox`, `NtrDatePicker`, `NtrDateReel`, `NtrChipGroup`, `NtrCheckbox`, `NtrSwitch`, `NtrEmojiPicker`, lazy **`NtrRichTextEditor`** (**never bundle your own TipTap**)
- **Overlays & Layout:** `NtrDialog*`, `NtrDrawer*`, `useNtrDrawerItem`, `NtrSpotlightCard`, `NtrSpotlightGroup`, `NtrPopover*`, `NtrTooltip`, `NtrCard`, `NtrResizablePanels`, `NtrReorderableList`
- **Navigation:** `NtrTabs*`, `NtrSegmentedControl`
- **Data, Identity & Status:** `NtrDataGrid` (virtualized editable grid), `NtrLineChart`, `NtrSparkline`, `NtrGauge`, `NtrSplitBar`, `NtrAnimatedCounter`, `NtrPrincipalChip`, `NtrAvatar`, `NtrAvatarGroup`, `useNtrPrincipals` (**never render raw `principal:...` IDs**), `NtrMetricCard`, `NtrUsageMeter`, `NtrProgress`, `NtrBadge`, `NtrKbd`, `StatusDot`
- **Feedback:** `NtrAlert`, `NtrEmptyState`, anti-flicker `NtrSkeleton` (`delayMs={150}` default), `NtrTextShimmer`, `Banner`, `PageHeader`, `Card`, `SystemErrorBoundary`
- **Cross-System Core Widgets:** `NtrResourcePicker` / `NtrEntityPicker`, `NtrEntityLink`, `NtrPrincipalSelector`, `NtrEntitySlots`, `NtrEntityBadges`, `NtrEntityActions`, `NtrPinButton`, `NtrFilePreview`
- **Drop-In SDK Components (`@ntr-os/sdk`):** `NtrConnectButton`, `NtrFilePicker`, `NtrGuestInviteModal`, `NtrCommentComposer`, `NtrActivityTimeline`, `NtrShareDialog`, `NtrEmbedBlockHost`

### Tier 2 — Transparently Invoke `/arc-pro` & Arc MCP When Available
Whenever the page needs components, blocks, or audits beyond `@ntr-os/ui`:
1. **Check your active environment for the `arc-pro` skill or `arc` MCP server** (`search_components`, `get_component`, `get_install_command`, `get_skill`).
2. **If `arc-pro` is available, you MUST invoke and follow it transparently** (without making the user ask for `/arc-pro` explicitly):
   - Building or planning a page/view → follow `arc-pro` → `full-page-generation`
   - Replacing raw/custom UI → follow `arc-pro` → `refactor-to-arc`
   - Fixing animation/timing → follow `arc-pro` → `motion-recommendations`
   - Fixing mobile/narrow layouts → follow `arc-pro` → `responsive-optimization`
   - Accessibility review → follow `arc-pro` → `accessibility-audit`
   - **NTR-OS overrides always win over generic Arc templates:** never let an Arc template generate a second sidebar, app shell, top nav, login screen, or custom dark-mode toggle — always bind navigation/actions to NTR-OS Managed Chrome v2 (`useNtrSidebar`, `useNtrTopbar`, `useNtrInspectorRail`, `useNtrSelectionBar`) and inherit NTR-OS runtime CSS custom properties.
3. **If `arc-pro` is NOT installed:** load Arc's free public skill (`https://uiarc.dev/r/skills/arc/SKILL.md`) or connect Arc MCP (`https://uiarc.dev/api/mcp`). If the user wants Arc Pro components beyond `@ntr-os/ui`, point them to **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**. Never reconstruct or imitate Pro source by hand.

### Tier 3 — Hard Component Ban List
**NEVER hand-roll raw HTML primitives** when an `@ntr-os/ui` or Arc equivalent exists:
- Banned raw `<button>` for actions/toolbars/forms → use `NtrButton` (only permitted for semantic icon triggers explicitly wrapped in `NtrTooltip` inside custom canvas rows).
- Banned raw `<input>`, `<select>`, `<textarea>` → use `NtrInput`, `NtrSearchField`, `NtrSelect`, `NtrCombobox`, `NtrRichTextEditor`.
- Banned `position: absolute` custom dropdowns, popovers, or tooltips → use portal-backed `NtrDropdownMenu`, `NtrSelect`, `NtrPopover*`, `NtrTooltip`.
- Banned custom modal backdrops/dialogs → use `NtrDialog*` / `NtrDrawer*`.
- Banned unbounded `<table>` for collections that can exceed ~50 rows → use `<NtrDataGrid />` with cursor pagination.

---

## 2. Mandatory 5-Line Flow & Hierarchy Brief (Before Writing JSX)

Before coding any new view or substantial UI redesign, write a short internal brief (and pick a matching layout skeleton from [`references/archetypes.md`](references/archetypes.md)):

```text
Job:            What the user came here to accomplish in 1 sentence
Archetype:      list-grid | entity-detail | kpi-overview | form-settings
Reading Flow:   Primary focal point -> secondary scan path (left-to-right, top-to-bottom)
Primary CTA:    Exactly ONE variant="primary" button (name it; all others are secondary/ghost/menu)
States:         Loading (NtrSkeleton) | Empty (NtrEmptyState) | Error (NtrAlert) | Populated
```

### Flow & Subtraction Rules
- **One primary action per screen:** Never place two `variant="primary"` buttons side-by-side. Demote secondary actions to `variant="secondary"` / `ghost`, `NtrDropdownMenu`, or `useNtrTopbar`.
- **Three-tier hierarchy max:** Page/View Title → Section Heading → Metadata/Body. Separate groups with whitespace first, `1px solid var(--border)` only for real functional boundaries.
- **No card-in-card soup:** Never nest bordered rounded cards inside bordered rounded cards unless representing distinct interactive records inside a clearly distinct container.
- **No AI layout clichés:** Avoid repetitive equal 3-card feature rows, unsolicited purple/rainbow gradients, gratuitous eyebrow labels above every heading, or centered hero blocks on operational workspace screens.

---

## 3. Hard Spatial Grid & Alignment Contract

Follow these geometric rules **strictly** so sibling elements align to the pixel:

### A. 4px / 8px Spatial Rhythm
- Use **only** spacing multiples of 4px (`4, 8, 12, 16, 20, 24, 32px` via `--space-*` tokens).
- **Banned:** arbitrary pixel tweaks (`13px`, `15px`, `18px`, `22px`) or random per-element `margin-top` hacks to "nudge" misaligned items. Fix the parent flex/grid alignment instead.

### B. Control Height Parity Matrix (Same Row = Exact Same Height)
Every interactive control placed in the same horizontal row (toolbar, filter bar, search + button pair, inline form row, modal footer) **MUST share the exact same size tier**:
- **Compact (`sm`):** `32px` height
- **Standard (`md` — default):** `36px` height
- **Comfortable (`lg`):** `40px` height
- Rules for horizontal control groups:
  - Parent uses `display: flex; align-items: center; gap: 8px;` (or `12px`).
  - Never mix an `NtrInput` (`md` = 36px) next to an `NtrButton size="sm"` (`32px`) or an unstyled native `<select>`.
  - **Labeled inline forms:** If an input has a `<label>` above it and sits beside an action button in the same row, align the row with **`align-items: end`** (so the button aligns flush with the input box, never floating midway between the label and the box!).
  - All controls in a row share `var(--radius-control)` and matching `line-height`.

### C. Grid-First Architecture & Equal-Height Siblings
- Every page/view owns **one explicit CSS Grid** (see [`references/archetypes.md`](references/archetypes.md)) so left and right outer edges align vertically from top to bottom across all sections.
- **Never** build multi-column layouts out of nested ad-hoc `display: flex` divs with arbitrary `%` widths.
- **Equal-height sibling cards:** Cards sharing a grid row MUST stretch cleanly:
  - Grid container: `align-items: stretch` (default).
  - Each card: `height: 100%; display: flex; flex-direction: column; min-width: 0;`.
  - Card body: `flex: 1; min-height: 0;`.
  - Card footer/actions: `margin-top: auto;` — or use `grid-template-rows: subgrid` when internal headers/metrics must align across sibling cards.
- **Overflow & French Copy Resilience:** French UI labels are typically **20–30% longer** than English. Always set `min-width: 0` on flex/grid children, `white-space: nowrap; flex-shrink: 0` on buttons/badges/timestamps, and `overflow: hidden; text-overflow: ellipsis` or `line-clamp` on dynamic titles/descriptions so long strings never break row height or overflow horizontally.

---

## 4. Non-Negotiable NTR-OS Platform & Language Invariants

1. **English-Only Technical Symbols (Mandatory):** Even when prompted in French, write **every** file name, component, hook, prop, variable, CSS class, Protobuf symbol, MCP tool/param, and DB table/column strictly in **English**. Localized French/English copy belongs **exclusively** in `ui/locales/en.json` and `ui/locales/fr.json` via `useNtrT`.
2. **Managed Chrome v2:** Drive navigation and chrome via `useNtrSidebar`, `useNtrTopbar` (`canvas: "flush"` for edge-to-edge `<NtrDataGrid fillHeight />`), `useNtrInspectorRail`, `useNtrShortcuts`, and `useNtrSelectionBar` (strict `NtrIconName` union). Never render a second app sidebar.
3. **Runtime Theme & Skin:** Never hardcode `#ffffff`, `#f8fafc`, `#111827`, or dark-mode toggles. Use only NTR-OS runtime CSS custom properties (`--background`, `--surface`, `--surface-raised`, `--surface-muted`, `--foreground`, `--text-secondary`, `--text-muted`, `--border`, `--border-subtle`, `--border-strong`, `--accent`, `--accent-subtle`, `--accent-foreground`, `--ntr-sys-accent`, `--success`, `--warning`, `--danger`, `--font-display`, `--font-body`, `--font-mono`, `--radius-control`, `--radius-panel`, `--radius-surface`). Scope styles via `useNtrSystemStyles("<system-id>", CSS_STRING)`.
4. **Clean Card Clipping & Portal Overlays:** Put `overflow: hidden` on rounded card surfaces (`border-radius: var(--radius-surface, 16px)`) containing tables.
5. **Honest Loading & Principal Hydration:** Render `<NtrSkeleton />` (`delayMs={150}`) instead of fake zeros while loading; render users via `useNtrPrincipals`, `<NtrPrincipalChip />`, and `<NtrAvatar />` (never raw `principal:...` IDs).

---

## 5. NTR Preview Studio v2 (`*.preview.tsx`) & Visual Verification Loop

**Do NOT accept or report UI work as complete after only running `tsc` / `vite build`.**

### A. Choose Verification Mode First (Ask the Developer by Default)
Before starting visual verification on a UI slice — unless the developer already specified their preference — **ask which workflow they prefer**:
1. **Fast Headless Screenshots (`pnpm preview:shot`)** — *fastest for autonomous iteration (~0.5s per warm pass)*: author/update a colocated `<Component>.preview.tsx` fixture, run `pnpm preview:shot <id> --widths=1440,680,390 --themes=light,dark --locales=en,fr --strict` (warm background Chrome/Vite daemon, in-page CDP state switching, 2× Retina, native `prefers-reduced-motion: reduce`, isolated per-state PNGs + expanded geometry/contrast/touch/token audit), inspect every PNG visually, fix until 0 errors, and clean up temporary shots.
2. **Interactive Live Browser (NTR Preview Studio v2)** — *best for co-design, testing live animations/popovers, and dropping direct feedback*: open `/?preview=<id>` (Core Shell) or `/<system>/__preview?preview=<id>` (Systems, served automatically from Core via `@ntr-os/preview` -> `/shared/ntr-preview.js`).

### B. Colocated `*.preview.tsx` Fixtures & Studio v2 Capabilities
Every non-trivial component or view you build or redesign **should have a colocated sibling `<Component>.preview.tsx` fixture** exporting `export const preview: NtrPreviewSpec` (`id`, `title`, `category`, optional `componentName`/`controls`/`tags`, and named `states` covering populated, loading, empty, error, narrow widths, and open/active variants):
- **Single-state-at-a-time stage:** Studio renders one active variant at a time cleanly; navigate via the sidebar fixture→state tree, topbar variant switcher, `[` / `]` shortcuts, or `Cmd+K` fuzzy jump.
- **Declarative `controls` & Copy JSX:** Declare optional typed `controls` (`boolean`, `select`, `text`, `number`) on a spec or state — read them via `ctx.controls` and optionally provide `jsx: (controls) => string` for 1-click Copy JSX.
- **Live Mock Shell & Actions Tab:** Components calling `useNtrToast`, `useNtrConfirm`, `useNtrEntityInspector`, `useNtrTopbar`, `useNtrSidebar`, or `navigate` work interactively inside the stage and log every call in the **Actions** tab.
- **Full NTR-OS Environment & Overlays:** Test Light/Dark, all 5 Surface Skins, 8 Accents, Density (`compact`/`comfortable`), Font Scale (`sm`–`xl`), EN/FR, Principal (`INTERNAL`/`EXTERNAL`), drag-to-resize viewport presets (`Full`, `680px`, `768px`, `390px`), 4px/8px Baseline Grid (`G`), Hover Bounding-Box Ruler, Visual Audit click-to-highlight, Pin Comment -> Copy LLM Prompt, and the built-in **`@ntr-os/ui` Catalog**.
- **Zero Production Bytes:** Strictly gated behind `import.meta.env.DEV` in Systems and Core Shell; Core's Studio engine itself is code-split behind `/shared/ntr-preview.js` so normal production loads download zero extra bytes.

### C. Mandatory 3-Stage Verification Loop (Static + Expanded Audit + Visual Screenshots)
Run all three gates (details and scripts in [`references/visual-verify.md`](references/visual-verify.md)):

1. **Gate 1 — Static Anti-Slop & Build Check:**
   - Grep modified `ui/src/**` files for banned raw `<button`/`<input`/`<select`/`<textarea`, hardcoded hex colors, non-4px arbitrary spacing, and non-English symbols.
   - Run `(cd ui && pnpm build)` and confirm zero TypeScript or Vite errors.
2. **Gate 2 — Expanded NTR-UI Audit (`window.__NTR_AUDIT__()`):**
   - Run `pnpm preview:shot <id> --widths=1440,680 --themes=light,dark --strict` (use `--strict-all` to also gate on WCAG AA contrast, mobile touch targets `< 36px`, missing image `alt`, and inline hardcoded color warnings; `--stop-daemon` tears down the warm daemon if needed).
   - Confirm: zero horizontal sibling controls with `Δheight > 1px` or `ΔcenterY > 2px`, zero unequal-height cards in the same grid row, zero horizontal overflow (`scrollWidth > clientWidth`) at `390px` / `680px` / `1440px`, zero broken images, and zero console errors.
3. **Gate 3 — Visual Screenshot Self-Inspection (ALWAYS Reduced Motion!):**
   - **CRITICAL: Always enable `prefers-reduced-motion: reduce`** (`&motion=reduce` + native CDP/Playwright `reducedMotion: "reduce"` + `document.fonts.ready`) before taking screenshots! Arc UI uses smooth fade/spring entrances that cause mid-transition screenshots to look faded or blurry if motion is left enabled.
   - Inspect isolated per-state PNGs across Light & Dark (plus `fr` and narrow `680px`/`390px` widths when applicable) using your image-reading capability against the 6-point rubric in [`references/visual-verify.md`](references/visual-verify.md).
   - **Fix-and-re-capture loop:** If either the audit OR your visual inspection catches a defect, fix it, **re-capture** (~0.5s via warm daemon), and visually confirm the fix (up to 3 tight iterations). Delete temporary `/tmp/ntr-preview-shots/` or `/tmp/ntr-ui-verify/` files before finishing so none are committed to git.
