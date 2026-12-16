---
name: ntr-ui
description: NTR-UI — First-party NTR-OS spatial architecture, component-reuse, theming, motion, accessibility, and real-environment visual-verification workflow for NTR-OS Systems and Core Shell. Always read and apply automatically when building, redesigning, polishing, or auditing React UI inside NTR-OS. Transparently delegates to /arc-pro and Arc MCP when available.
---

# NTR-UI — Spatial, Component & Visual Engineering Skill

Use this workflow **automatically** whenever creating, redesigning, polishing, or auditing React UI inside NTR-OS Core Shell (`ui/shell`, `ui/ntr-ui`) or any NTR-OS System (`systems/*/ui` or external repos). Its goal is to eliminate "LLM UI drift" — aimless layouts, misaligned neighboring controls, mismatched heights, ad-hoc flex soup, and reinvented components — and to verify every UI change **visually against the real local NTR-OS instance (`http://localhost:8080`)**.

For booting, reusing, and hot-attaching the shared local NTR-OS environment (`~/.ntr/local`), follow **`ntr-dev`** (`.agents/skills/ntr-dev/SKILL.md`).

---

## 1. Primitive Reuse & Transparent `/arc-pro` Escalation (Zero Component Recreation)

Before writing a single line of JSX, follow this strict **3-tier primitive lookup**:

### Tier 1 — `@ntr-os/ui` First (Zero Bundle Cost)
Always inspect `ui/src/ntr-env.d.ts` (or browse live at `http://localhost:8080/@ntr-ui` in dev mode) and reuse the **60+ Arc primitives and Pro-grade components pre-exposed by the NTR-OS Core Shell** via `@ntr-os/ui`:
- **Actions & Menus:** `NtrButton`, `NtrDropdownMenu`, `NtrCopyButton`, `NtrConfirmPopover`
- **Inputs & Pickers:** `NtrInput`, `NtrSearchField`, `NtrSelect`, `NtrCombobox`, `NtrDatePicker`, `NtrDateReel`, `NtrChipGroup`, `NtrCheckbox`, `NtrSwitch`, `NtrEmojiPicker`, lazy **`NtrRichTextEditor`** (**never bundle your own TipTap**)
- **Overlays & Layout:** `NtrDialog*`, `NtrDrawer*`, `useNtrDrawerItem`, `NtrSpotlightCard`, `NtrSpotlightGroup`, `NtrPopover*`, `NtrTooltip`, `NtrCard`, `NtrResizablePanels`, `NtrReorderableList`
- **Navigation:** `NtrTabs*`, `NtrSegmentedControl`
- **Data, Identity & Status:** `NtrDataGrid` (virtualized editable grid), `NtrLineChart`, `NtrSparkline`, `NtrGauge`, `NtrSplitBar`, `NtrAnimatedCounter`, `NtrPrincipalChip`, `NtrAvatar`, `NtrAvatarGroup`, `useNtrPrincipals` (**never render raw `principal:...` IDs**), `NtrMetricCard`, `NtrUsageMeter`, `NtrProgress`, `NtrBadge`, `NtrKbd`, `StatusDot`
- **Feedback:** `NtrAlert`, `NtrEmptyState`, anti-flicker `NtrSkeleton` (`delayMs={150}` default), `NtrTextShimmer`, `NtrValueRoll`, `Banner`, `PageHeader`, `Card`, `SystemErrorBoundary`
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

### D. Unified Concentric Radius Ramp (Zero Radius Drift)
Never hardcode arbitrary pixel radii (`7px`, `9px`, `10px`, `18px`) per component. Every rounded corner in NTR-OS MUST obey the strictly monotonic global token scale (`outer >= inner`):
- **Micro** (badges, kbd shortcuts, inline tags): `5px–6px` (or `var(--radius-pill)` / `9999px` strictly for true circles like avatars & status dots).
- **Controls** (`var(--radius-control)` — `8px` compact / `9px` comfortable): buttons, inputs, search fields, selects, tab bar shells, segmented control shells.
- **Panels & Lists** (`var(--radius-panel)` — `10px` compact / `12px` comfortable): cards, list groups, tables, tiles, dropdown menus, popovers.
- **Surfaces & Modals** (`var(--radius-surface)` — `14px` compact / `16px` comfortable): dialogs, drawers, shell floating frame.
- **Concentric nesting rule:** Any inset element inside a rounded container MUST compute `innerRadius = outerRadius - padding` (e.g. `calc(var(--radius-control) - 3px)` for active tab pills, `calc(var(--radius-panel) - 4px)` for inset row hovers). Never let a smaller control look rounder than the panel or list container below/around it.

### E. Directional Value-Swap Motion Rule (Arc Value Roll)
Pure Arc controls (`NtrSelect`, `NtrDatePicker`, `NtrNumberField`) animate displayed value changes with a **directional vertical roll + soft blur (`2px`)**. Whenever you build a custom picker, popover trigger, status pill, priority/team/assignee selector, or interactive field that swaps its displayed value, **NEVER snap text or icons in 1 frame**:
- **Use `<NtrValueRoll />` from `@ntr-os/ui` (Preferred — Zero Boilerplate):** Wrap the trigger's displayed icon/label in `<NtrValueRoll valueKey={selected.id} index={selectedIndex}>...</NtrValueRoll>`. Moving to a later/higher option automatically rolls up from below (`y: +5px -> 0`), moving to an earlier/lower option drops down from above (`y: -5px -> 0`), with `2px` soft blur (`motionTokens.blur.subtle`), opacity crossfade, `mode="popLayout"`, `initial={false}`, and an automatic instant crossfade under `prefers-reduced-motion`.
- **Companion Popover Trigger Physics:**
  - **No trigger press-scale on popover anchors** (Radix measures the trigger box on `pointerdown` to position the menu; use color/border feedback only).
  - **Smooth chevron rotation** (`180deg` on `data-state="open"`).
  - **Gliding active-row highlight** inside custom option lists and strict `prefers-reduced-motion` instant-crossfade fallback.

---

## 4. Non-Negotiable NTR-OS Platform & Language Invariants

1. **English-Only Technical Symbols (Mandatory):** Even when prompted in French, write **every** file name, component, hook, prop, variable, CSS class, Protobuf symbol, MCP tool/param, and DB table/column strictly in **English**. Localized French/English copy belongs **exclusively** in `ui/locales/en.json` and `ui/locales/fr.json` via `useNtrT`.
2. **Managed Chrome v2:** Drive navigation and chrome via `useNtrSidebar`, `useNtrTopbar` (`canvas: "flush"` for edge-to-edge `<NtrDataGrid fillHeight />`), `useNtrInspectorRail`, `useNtrShortcuts`, and `useNtrSelectionBar` (strict `NtrIconName` union). Never render a second app sidebar.
3. **Runtime Theme & Skin:** Never hardcode `#ffffff`, `#f8fafc`, `#111827`, or dark-mode toggles. Use only NTR-OS runtime CSS custom properties (`--background`, `--surface`, `--surface-raised`, `--surface-muted`, `--foreground`, `--text-secondary`, `--text-muted`, `--border`, `--border-subtle`, `--border-strong`, `--accent`, `--accent-subtle`, `--accent-foreground`, `--ntr-sys-accent`, `--success`, `--warning`, `--danger`, `--font-display`, `--font-body`, `--font-mono`, `--radius-control`, `--radius-panel`, `--radius-surface`). Scope styles via `useNtrSystemStyles("<system-id>", CSS_STRING)`.
4. **Clean Card Clipping & Portal Overlays:** Put `overflow: hidden` on rounded card/table surfaces (`border-radius: var(--radius-panel)`) containing tables or list rows.
5. **Honest Loading & Principal Hydration:** Render `<NtrSkeleton />` (`delayMs={150}`) instead of fake zeros while loading; render users via `useNtrPrincipals`, `<NtrPrincipalChip />`, and `<NtrAvatar />` (never raw `principal:...` IDs).

---

## 5. Real-Environment Visual Verification (`http://localhost:8080`)

**Do NOT accept or report UI work as complete after only running `tsc` / `vite build`.**
**NEVER create fake `*.preview.tsx` fixture files or mock shells** — verify directly on the real, populated local NTR-OS instance (`http://localhost:8080`).

### A. Ask Verification Mode Upfront (Unless Already Specified)
Before verifying a UI slice — unless the developer already specified their preference — **ask which of the 3 modes they want**:
1. **Autonomous (`pnpm ui:audit <route>`)** — headless CDP check against real `http://localhost:8080` via `/_ntr/dev/login`, enforcing native `prefers-reduced-motion: reduce`, running the DOM geometry/overflow/broken-image/console audit across Light & Dark and desktop/narrow widths, and saving 2× Retina PNGs to `/tmp/ntr-ui-audit/` for visual self-inspection and fix-loop.
2. **Interactive — Integrated Browser** *(default when the user asks for "interactive mode")* — ensure the shared local NTR-OS stack is running + hot-attach Vite HMR (see `ntr-dev`), then open `http://localhost:8080/_ntr/dev/login?next=<route>` in the integrated browser (`browser` subagent) for live HMR + point-and-click-and-comment co-design.
3. **Interactive — Real Chrome (`chrome-devtools` MCP)** *(when the user asks for a real Chrome window)* — open/attach to the same live `http://localhost:8080/_ntr/dev/login?next=<route>` URL in real Chrome via `chrome-devtools` MCP (and use `inspect-in-devtools` / `get_devtools_comments` for interactive DevTools commenting).

### B. Isolated Component Experiments (`/@ntr-ui` & `/@ntr-ui/lab`)
When working on an isolated `@ntr-os/ui` primitive or comparing visual variations side-by-side before placing them on a page:
- Browse live primitives inside the real Shell at **`http://localhost:8080/@ntr-ui`** (dev-only; 0 production bytes).
- Drop temporary side-by-side variations into **`ui/shell/src/dev/NtrUiLab.tsx`** and view them with instant HMR at **`http://localhost:8080/@ntr-ui/lab`** (real themes, skins, accents, density, and Managed Chrome). Reset `NtrUiLab.tsx` to its placeholder before committing.

### C. Mandatory 3-Gate Verification Loop (Static + DOM Audit + Visual Inspection)
Run all three gates (details and snippet in [`references/visual-verify.md`](references/visual-verify.md)):
1. **Gate 1 — Static Anti-Slop & Build Check:**
   - Grep modified UI files for banned raw `<input`/`<select`/`<textarea`, hardcoded hex colors, non-4px arbitrary spacing, and non-English symbols.
   - Run `pnpm build` (or `pnpm --filter @ntr-os/shell build` for Core Shell) and confirm zero TypeScript or Vite errors.
2. **Gate 2 — Real-Page DOM Geometry & Console Audit:**
   - Ensure local NTR-OS is running (`ntr-dev`) and the target frontend is hot-attached (`ntr dev attach .` or `ntr dev attach . --ui-only`).
   - Run `pnpm ui:audit <route> --themes=light,dark --widths=1440,680 --strict` (or evaluate the DOM audit snippet in Interactive Mode).
   - Confirm: zero horizontal overflow (`scrollWidth > clientWidth`), zero horizontal sibling controls with `Δheight > 1px` or `ΔcenterY > 2px`, zero unequal-height grid cards, zero broken images, and zero console errors.
3. **Gate 3 — Visual Screenshot Self-Inspection (ALWAYS Reduced Motion!):**
   - **CRITICAL:** Always enforce `prefers-reduced-motion: reduce` + `document.fonts.ready` before capturing screenshots so Arc spring animations never blur mid-frame.
   - Inspect screenshots across Light & Dark (and narrow `680px`/`390px` widths when relevant) against the 6-point rubric in [`references/visual-verify.md`](references/visual-verify.md).
   - Fix any defect, let Vite HMR update instantaneously, re-verify, and remove `/tmp/ntr-ui-audit/` when done.
