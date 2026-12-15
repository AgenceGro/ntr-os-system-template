# UI, Arc Design System & NTR-OS Runtime Theming

Every NTR-OS System should look, feel, and behave like a native part of **NTR-OS** — cohesive typography, shared Light/Dark skin, portal-safe overlays, keyboard navigation, and zero redundant chrome.

---

## 1. Arc UI & Arc Pro

We strongly encourage using **Arc UI** as the visual component library for all NTR-OS Systems.

- **Pre-Exposed Shell Bridge (`@ntr-os/ui`):** NTR-OS Core already bundles and exposes **60+ Arc components** through `@ntr-os/ui` at **zero extra bundle size** (including lazy `<NtrRichTextEditor />` so you never bundle TipTap yourself). Always import from `@ntr-os/ui` first!
- **Arc Pro Components & Workflows:** Arc UI includes free components and paid **Arc Pro** components (e.g., advanced DataGrids, Command menus, multi-series charts, full-page & audit workflows).
  - **Need an Arc Pro license?** Non-Pro developers and teams can purchase Arc Pro directly here: **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**
- **Bundled First-Party Skill (`NTR-UI`):** [`.agents/skills/ntr-ui/SKILL.md`](../.agents/skills/ntr-ui/SKILL.md) is committed directly inside this repository so AI coding agents automatically plan, build, polish, and visually audit NTR-OS interfaces (in reduced-motion mode) using `@ntr-os/ui` and Arc standards without needing to be prompted, transparently escalating to `/arc-pro` & Arc MCP (`https://uiarc.dev/api/mcp`) when available. For additional Arc components without Pro, agents can also load Arc's free public skill (`https://uiarc.dev/r/skills/arc/SKILL.md`).

---

## 2. All 60+ Components Available Out of the Box in `@ntr-os/ui`

All types are pre-declared in [`ui/src/ntr-env.d.ts`](../ui/src/ntr-env.d.ts). Every dropdown, select, popover, combobox, date picker, dialog, and drawer renders in a **document-body portal** (`z-index: 1000+`), so menus never clip inside cards or tables.

### Actions & Inputs
- `NtrButton` (`variant`: `"primary" | "secondary" | "ghost" | "danger"`, `size`: `"sm" | "md" | "lg"`)
- `NtrDropdownMenu` (portal-backed action menu with icons, shortcuts, separators, danger tones)
- `NtrSelect` (portal-backed accessible select dropdown — prefer over raw `<select>`)
- `NtrCombobox` (searchable portal combobox with optional `creatable` support)
- `NtrDatePicker` (portal calendar picker with optional `presets`, `minDate`/`maxDate`, `clearable`)
- `NtrDateReel` (3D physical-momentum drum picker for `datetime` / `date` / `time` with presets, keyboard & reduced-motion support)
- `NtrChipGroup` (spring-animated single/multi filter chips with automatic `+N more` overflow folding)
- `NtrInput`, `NtrSearchField`, `NtrCheckbox`, `NtrSwitch`, `NtrCopyButton`, `NtrEmojiPicker`
- `NtrRichTextEditor` (lazy-loaded full-blown Markdown/HTML rich text editor with `/` slash commands, custom per-System `slashCommands`, transparent cross-System `embed_block` UISlot cards, `@` teammate mentions, `#` cross-system entity links with hover preview cards, inline image preview + lightbox, clickable file chips, and paste/drop/picker uploads with 2-way Attachments sync via `onUploadFile` / `onRemoveMedia` — **never bundle your own TipTap**)

### Overlays, Layout & Navigation
- `NtrDialog`, `NtrDialogTrigger`, `NtrDialogClose`, `NtrDialogContent`
- `NtrDrawer`, `NtrDrawerTrigger`, `NtrDrawerClose`, `NtrDrawerContent`, `useNtrDrawerItem`
- `NtrPopover`, `NtrPopoverTrigger`, `NtrPopoverContent`, `NtrPopoverClose`, `NtrPopoverAnchor`
- `NtrTooltip`, `NtrConfirmPopover` (inline destructive/async confirmation popover with progress)
- `NtrTabs`, `NtrTabsList`, `NtrTabsTrigger`, `NtrTabsContent`, `NtrSegmentedControl`
- `NtrCard`, `NtrResizablePanels` (horizontal/vertical split with `storageKey` persistence), `NtrReorderableList` (pointer drag + keyboard accessible reorder)

### Data Display, Charts, Identity & Feedback
- `NtrDataGrid` (Arc Pro server-virtualized editable grid — **mandatory** for any collection that can grow past a few hundred rows!)
- **Theme-Aware Charts:** `NtrLineChart`, `NtrSparkline`, `NtrGauge`, `NtrSplitBar`, `NtrAnimatedCounter` (automatically inherit the user's chosen skin, accent, and `--series-1`..`--series-4` chart tokens!)
- `NtrPrincipalChip`, `NtrAvatar`, `useNtrPrincipals` (automatically hydrate display names AND real user profile photos; clicking opens the Shell User Profile Drawer by default — pass `interactive={false}` to opt out), `NtrAvatarGroup`
- `NtrMetricCard`, `NtrUsageMeter`, `NtrProgress`, `NtrBadge`, `NtrKbd`, `StatusDot`
- `NtrAlert`, `NtrEmptyState`, `NtrSkeleton` (built-in anti-flicker `delayMs={150}` default; pass `delayMs={0}` for immediate), `NtrTextShimmer`, `Banner`, `PageHeader`, `Card`, `SystemErrorBoundary`

### NTR-OS Cross-System Widgets
- `NtrResourcePicker` / `NtrEntityPicker` (universal cross-system picker backed by Core Search with instant empty-query recents; supports single & multi-select)
- `NtrEntityLink` (inline pill/text link for URNs & routes with automatic `entity_hover_card` hover previews)
- `NtrPinButton` (one-click star/pin toggle pinning any entity URN to the user's Home Overview & `Cmd+K`)
- `NtrEntityActions` (renders declarative `entity_action` buttons contributed by peer Systems targeting an entity URN)
- `NtrPrincipalSelector` (pick NTR-OS workspace members)
- `NtrEntitySlots` & `NtrEntityBadges` (mount other Systems' contextual slots inside your detail pages)
- `NtrFilePreview` (inline/fullscreen previewer for Core Storage files)

*(Plus drop-in SDK components from `@ntr-os/sdk`: `NtrConnectButton`, `NtrFilePicker`, `NtrGuestInviteModal`, `NtrCommentComposer`, `NtrActivityTimeline`, `NtrShareDialog`, `NtrEmbedBlockHost`.)*

---

## 3. Inherit the Runtime NTR-OS 4-Axis Theme & Skin

**Never hardcode light-mode colors (`#fff`, `#f8fafc`, `#111827`) or add a custom dark-mode toggle.** Users customize **Mode** (`Light` / `Dark` / `System`), **Surface Skin** (`Default`, `Paper`, `Slate`, `Forest`, `High Contrast`), **Accent** (8 Arc palettes), and **Density** (`Compact` / `Comfortable`) per account in **Account → Appearance & locale**. NTR-OS injects semantic CSS custom properties onto `:root` at runtime so every System adapts automatically with zero extra code.

Always use these runtime CSS variables in your stylesheets:

| Category | CSS Custom Properties |
| --- | --- |
| **Surfaces** | `--background`, `--surface`, `--surface-raised`, `--surface-muted` |
| **Ink / Text** | `--foreground`, `--text-secondary`, `--text-muted` |
| **Borders** | `--border`, `--border-subtle`, `--border-strong` |
| **Accent & Brand** | `--accent`, `--accent-subtle`, `--accent-foreground`, `--ntr-sys-accent` |
| **Semantic Status** | `--success`, `--warning`, `--danger` |
| **Typography** | `--font-display`, `--font-body`, `--font-mono`, `--text-xs`, `--text-sm`, `--text-base`, `--text-lg` |
| **Radii** | `--radius-control`, `--radius-panel`, `--radius-surface` (16px) |
| **Spacing & Density** | `--space-1`..`--space-8`, `--ntr-row-py` (adapts to `comfortable` / `compact`) |

> **Table-in-Card Polish Rule:** Always apply `overflow: hidden` on rounded card surfaces (`border-radius: var(--radius-surface, 16px)`) that contain tables, so gray `<th>` headers and row hover backgrounds clip cleanly inside the card's rounded corners. Because `@ntr-os/ui` dropdowns and selects render via portals, `overflow: hidden` never clips menus.

Inject System-scoped CSS cleanly using `useNtrSystemStyles("my-system-id", css)` from `@ntr-os/sdk` (automatically cleaned up when switching Systems so styles never leak across apps).

---

## 4. Managed Chrome v2: No Duplicate Sidebars, Inspector Rails, or Bulk Bars

NTR-OS Core Shell owns five pieces of application chrome (with strict `NtrIconName` icon validation across all of them):
1. **Far-left Systems Dock** (60px pinned) — displays your custom SVG icon from `ui/assets/icon.svg` and badge counts from `NotificationService/SetBadgeCount`.
2. **Collapsible Managed Main Menu Sidebar** — populated by your System via `useNtrSidebar(config)`. **Do not render a second app-level sidebar inside your System canvas** unless it is strictly content-contextual (such as a document outline).
3. **Managed Top Bar & Subbar** — displays breadcrumbs, inline/grouped/overflow controls, `select` & `filter-menu` facets, search, and presence via `useNtrTopbar(config)`. Use `canvas: "flush"` when building edge-to-edge data tables or infinite canvases (like Business Core).
4. **Docked Persistent Right Inspector Rail** — mount contextual detail panels with `useNtrInspectorRail(config)` (auto-persists width & open state via `storageKey` and auto-injects a topbar `PanelRight` toggle button).
5. **View Shortcuts & Floating Bulk Bar** — register keyboard shortcuts via `useNtrShortcuts(bindings)` (auto-listed in the Shell `?` modal) and multi-select bulk actions via `useNtrSelectionBar(config)`.

---

## 5. Custom Animated SVG Rail Icon (`ui/assets/icon.svg`)

Every System provides an XSS-safe custom SVG icon (`<= 32 KB`, `viewBox` required, zero `<script>` / `on*` handlers, validated by `ntr lint`). NTR-OS toggles state attributes on your icon automatically so you can craft subtle CSS animations:
- `[data-ntr-hover="true"]` — user hovers your dock icon
- `[data-ntr-active="true"]` — your System is currently open
- `[data-ntr-notif-pending="true"]` — unread notifications > 0
- `[data-ntr-notif-pulse="true"]` — new notification just arrived
- `[data-ntr-status="warning" | "error"]` — health/alert indicator
- `var(--ntr-sys-accent)` — your System's accent color from `system.ntr.yaml`

## Home dashboard widgets

Read [Widgets](https://os.ntr.dev/docs/widgets.md) before implementing a provider. Use the inventory provider in `system.ntr.yaml` and `ui/src/index.tsx` as a working example. Prefer the shared `NtrWidget*` components and Core chart wrappers from `@ntr-os/ui` so future visual and accessibility improvements reach all Systems. Define settings in Protobuf. Only use synthetic previews. Check the viewing principal on every backend read and action. Migrate old overview slots explicitly.
