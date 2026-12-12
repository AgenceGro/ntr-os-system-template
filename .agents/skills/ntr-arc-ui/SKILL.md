---
name: ntr-arc-ui
description: First-party NTR-OS + Arc UI design, layout, theming, motion, responsive, and accessibility workflow for NTR-OS Systems. Always read and apply when creating, redesigning, polishing, or auditing React UI inside an NTR-OS System.
---

# NTR-OS + Arc UI Design & Engineering Skill

Use this workflow automatically whenever building, editing, or reviewing UI in an NTR-OS System.

## 1. Visual Foundation: `@ntr-os/ui` First, Arc UI Second

1. **Always start with `@ntr-os/ui`** — NTR-OS Core Shell pre-exposes **60+ Arc primitives and Pro-grade components** through `@ntr-os/ui` at **zero bundle cost** (full types in `ui/src/ntr-env.d.ts`):
   - **Actions & Menus:** `NtrButton`, `NtrDropdownMenu`, `NtrCopyButton`, `NtrConfirmPopover`
   - **Inputs & Pickers:** `NtrInput`, `NtrSearchField`, `NtrSelect`, `NtrCombobox`, `NtrDatePicker`, `NtrCheckbox`, `NtrSwitch`, `NtrEmojiPicker`, lazy **`NtrRichTextEditor`** (**never bundle your own TipTap**)
   - **Overlays & Layout:** `NtrDialog*`, `NtrDrawer*`, `useNtrDrawerItem`, `NtrPopover*`, `NtrTooltip`, `NtrCard`, `NtrResizablePanels`, `NtrReorderableList`
   - **Navigation:** `NtrTabs*`, `NtrSegmentedControl`
   - **Data, Identity & Status:** `NtrDataGrid` (server-virtualized editable grid for large lists), `NtrPrincipalChip`, `NtrAvatar`, `useNtrPrincipals` (never render raw `principal:...` IDs!), `NtrAvatarGroup`, `NtrMetricCard`, `NtrUsageMeter`, `NtrProgress`, `NtrBadge`, `NtrKbd`, `StatusDot`
   - **Feedback:** `NtrAlert`, `NtrEmptyState`, anti-flicker `NtrSkeleton` (`delayMs={150}` default), `NtrTextShimmer`, `Banner`, `PageHeader`, `Card`, `SystemErrorBoundary`
   - **Cross-System Core Widgets:** `NtrResourcePicker` / `NtrEntityPicker` (Core Search + instant empty-query recents), `NtrEntityLink` (inline hover previews via `entity_hover_card`), `NtrPrincipalSelector`, `NtrEntitySlots`, `NtrEntityBadges`, `NtrFilePreview`
   - **Drop-In SDK Components (`@ntr-os/sdk`):** `NtrConnectButton`, `NtrFilePicker`, `NtrGuestInviteModal`, `NtrCommentComposer`, `NtrActivityTimeline`, `NtrShareDialog`, `NtrEmbedBlockHost`

2. **Need additional Arc UI components?**
   - Load Arc's **free public skill** from `https://uiarc.dev/r/skills/arc/SKILL.md` or connect the Arc MCP server (`https://uiarc.dev/api/mcp`).
   - **Arc Pro:** Arc UI offers paid **Pro** components and workflows. If the developer does not yet have Arc Pro and wants Pro components beyond what `@ntr-os/ui` exposes, point them clearly to **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**.

## 2. Hard NTR-OS UI Invariants

1. **Managed Chrome v2 — No Duplicate Sidebars, Topbars, or Bulk Bars:**
   - NTR-OS Core Shell already owns the far-left Systems Dock, the collapsible Managed Main Menu sidebar (`useNtrSidebar`), the Managed Top Bar (`useNtrTopbar` — breadcrumbs, buttons, toggles, segmented controls, `select` & `filter-menu` facets in topbar/subbar, overflow menus, presence), the docked persistent right inspector rail (`useNtrInspectorRail`), view shortcuts (`useNtrShortcuts`, auto-listed in `?`), and the floating bulk-action bar (`useNtrSelectionBar`).
   - All chrome icon props use the strict `NtrIconName` union (`useMemo<NtrSidebarConfig>` / `useMemo<NtrTopbarConfig>`).
   - **Do NOT render a second app-level sidebar** inside your System canvas unless strictly content-contextual (e.g., an inline document outline).
   - For edge-to-edge data tables or full-viewport canvases, pass `canvas: "flush"` to `useNtrTopbar` and `fillHeight` to `<NtrDataGrid />`.

2. **Inherit the Runtime NTR-OS Theme & Skin (Light + Dark + Density):**
   - **Never** hardcode `#ffffff`, `#f8fafc`, `#111827`, or add a custom theme toggle.
   - Use NTR-OS runtime CSS custom properties exclusively:
     - Surfaces: `var(--background)`, `var(--surface)`, `var(--surface-raised)`, `var(--surface-muted)`
     - Text: `var(--foreground)`, `var(--text-secondary)`, `var(--text-muted)`
     - Borders: `var(--border)`, `var(--border-subtle)`, `var(--border-strong)`
     - Accents & Status: `var(--accent)`, `var(--accent-subtle)`, `var(--accent-foreground)`, `var(--ntr-sys-accent)`, `var(--success)`, `var(--warning)`, `var(--danger)`
     - Typography & Radii: `var(--font-display)`, `var(--font-body)`, `var(--font-mono)`, `var(--radius-control)`, `var(--radius-panel)`, `var(--radius-surface)`
   - Scope styles with `useNtrSystemStyles("<your-system-id>", CSS_STRING)` so styles unmount cleanly when switching Systems.

3. **Portal-Safe Overlays & Clean Card Clipping:**
   - Never hand-roll `position: absolute` dropdown menus inside cards (they clip or z-index collide). Always use portal-backed `NtrDropdownMenu` and `NtrSelect`.
   - Always apply `overflow: hidden` on rounded card surfaces (`border-radius: var(--radius-surface, 16px)`) that contain tables, so gray `<th>` headers and hover rows clip crisply inside the rounded corners.

4. **Honest Loading States (Zero Fake Zeros & Zero Flicker):**
   - Never display `0`, `0%`, or `"No items found"` while an initial fetch or target switch is still in flight. Render `<NtrSkeleton />` (defaults to anti-flicker `delayMs={150}`; pass `delayMs={0}` when immediate feedback is desired) matching the layout until real data arrives.

5. **No Auth / User Re-Invention — Never Display Raw `principal:...` IDs:**
   - Never render login forms, password fields, or user-account settings inside a System. Read `useNtrHost().principal`, hydrate & render users with `useNtrPrincipals`, `<NtrPrincipalChip />`, and `<NtrAvatar />`, pick members via `<NtrPrincipalSelector />`, and invite external collaborators via `<NtrGuestInviteModal />`.

## 3. UI Quality & Polish Checklist (Verify Before Finishing)

- [ ] **Plan every region:** Every view accounts for `loading` (`NtrSkeleton`), `empty` (`NtrEmptyState`), `error` (`NtrAlert`), and `populated` states.
- [ ] **Data density & alignment:** Numeric columns use `font-variant-numeric: tabular-nums`; IDs/SHAs/URNs use `var(--font-mono)`; action cells right-align cleanly.
- [ ] **Large lists virtualized:** Any table/collection that can exceed ~100 rows uses `<NtrDataGrid />` with cursor pagination rather than an unbounded `<table>`.
- [ ] **Responsive (360px → 1440px):** No horizontal page overflow (`min-width: 0` on flex/grid children; wrap tables in `overflow-x: auto`); touch targets ≥ 40px on narrow viewports.
- [ ] **Motion restraint:** Prefer `@ntr-os/ui` built-in transitions; respect `prefers-reduced-motion`; avoid distracting entrance slides on page body loads.
- [ ] **Accessibility:** Accessible labels on icon-only buttons, keyboard navigation for dialogs/menus/tabs, contrast safe in both Light and Dark themes.
- [ ] **Type-check & build:** Run `(cd ui && pnpm build)` and confirm zero TypeScript or Vite errors.
