# UI, Arc Design System & NTR-OS Runtime Theming

Every NTR-OS System should look, feel, and behave like a native part of **NTR-OS** — cohesive typography, shared Light/Dark skin, portal-safe overlays, keyboard navigation, and zero redundant chrome.

---

## 1. Arc UI & Arc Pro

We strongly encourage using **Arc UI** as the visual component library for all NTR-OS Systems.

- **Pre-Exposed Shell Bridge (`@ntr-os/ui`):** NTR-OS Core already bundles and exposes **45+ Arc components** through `@ntr-os/ui` at **zero extra bundle size**. Always import from `@ntr-os/ui` first!
- **Arc Pro Components & Workflows:** Arc UI includes free components and paid **Arc Pro** components (e.g., advanced DataGrids, Command menus, multi-series charts, full-page & audit workflows).
  - **Need an Arc Pro license?** Non-Pro developers and teams can purchase Arc Pro directly here: **[https://uiarc.dev/?ref=tiger](https://uiarc.dev/?ref=tiger)**
- **Bundled First-Party Skill:** [`.agents/skills/ntr-arc-ui/SKILL.md`](../.agents/skills/ntr-arc-ui/SKILL.md) is committed directly inside this repository so AI coding agents automatically plan, build, polish, and audit NTR-OS interfaces using `@ntr-os/ui` and Arc standards without needing to be prompted. For additional Arc components, agents can also load Arc's free public skill (`https://uiarc.dev/r/skills/arc/SKILL.md`) or connect the Arc MCP server (`https://uiarc.dev/api/mcp`).

---

## 2. All 45+ Components Available Out of the Box in `@ntr-os/ui`

All types are pre-declared in [`ui/src/ntr-env.d.ts`](../ui/src/ntr-env.d.ts). Every dropdown, select, dialog, and drawer renders in a **document-body portal** (`z-index: 1000+`), so menus never clip inside cards or tables.

### Actions & Inputs
- `NtrButton` (`variant`: `"primary" | "secondary" | "ghost" | "danger"`, `size`: `"sm" | "md" | "lg"`)
- `NtrDropdownMenu` (portal-backed action menu with icons, shortcuts, separators, danger tones)
- `NtrSelect` (portal-backed accessible select dropdown — prefer over raw `<select>`)
- `NtrInput`, `NtrSearchField`, `NtrCheckbox`, `NtrCopyButton`, `NtrEmojiPicker`

### Overlays & Navigation
- `NtrDialog`, `NtrDialogTrigger`, `NtrDialogClose`, `NtrDialogContent`
- `NtrDrawer`, `NtrDrawerTrigger`, `NtrDrawerClose`, `NtrDrawerContent`, `useNtrDrawerItem`
- `NtrTabs`, `NtrTabsList`, `NtrTabsTrigger`, `NtrTabsContent`
- `NtrSegmentedControl`

### Data Display & Feedback
- `NtrDataGrid` (Arc Pro server-virtualized editable grid — **mandatory** for any collection that can grow past a few hundred rows!)
- `NtrMetricCard`, `NtrUsageMeter`, `NtrProgress`, `NtrBadge`, `StatusDot`, `NtrAvatarGroup`
- `NtrAlert`, `NtrEmptyState`, `NtrSkeleton`, `NtrTextShimmer`, `Banner`, `PageHeader`, `Card`, `SystemErrorBoundary`

### NTR-OS Cross-System Widgets
- `NtrEntityPicker` (pick Organizations, People, Projects, Contracts, or any System entity)
- `NtrPrincipalSelector` (pick NTR-OS workspace members)
- `NtrEntitySlots` & `NtrEntityBadges` (mount other Systems' contextual slots inside your detail pages)
- `NtrFilePreview` (inline/fullscreen previewer for Core Storage files)

*(Plus drop-in SDK components from `@ntr-os/sdk`: `NtrConnectButton`, `NtrFilePicker`, `NtrGuestInviteModal`, `NtrCommentComposer`, `NtrActivityTimeline`, `NtrShareDialog`, `NtrEmbedBlockHost`.)*

---

## 3. Inherit the Runtime NTR-OS Theme & Skin

**Never hardcode light-mode colors (`#fff`, `#f8fafc`, `#111827`) or add a custom dark-mode toggle.** NTR-OS injects semantic CSS custom properties onto `:root` at runtime and switches them seamlessly between **Light** and **Dark** mode (and between **Comfortable** and **Compact** density).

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

## 4. Chrome Ownership: No Duplicate Sidebars or Topbars

NTR-OS Core Shell owns three pieces of application chrome:
1. **Far-left Systems Dock** (60px pinned) — displays your custom SVG icon from `ui/assets/icon.svg` and badge counts from `NotificationService/SetBadgeCount`.
2. **Collapsible Managed Main Menu Sidebar** — populated by your System via `useNtrSidebar(config)`. **Do not render a second app-level sidebar inside your System canvas** unless it is strictly content-contextual (such as a document outline).
3. **Managed Top Bar** — displays your System's breadcrumbs and inline/grouped/overflow controls via `useNtrTopbar(config)`. Use `canvas: "flush"` when building edge-to-edge data tables or infinite canvases (like Business Core).

---

## 5. Custom Animated SVG Rail Icon (`ui/assets/icon.svg`)

Every System provides an XSS-safe custom SVG icon (`<= 32 KB`, `viewBox` required, zero `<script>` / `on*` handlers, validated by `ntr lint`). NTR-OS toggles state attributes on your icon automatically so you can craft subtle CSS animations:
- `[data-ntr-hover="true"]` — user hovers your dock icon
- `[data-ntr-active="true"]` — your System is currently open
- `[data-ntr-notif-pending="true"]` — unread notifications > 0
- `[data-ntr-notif-pulse="true"]` — new notification just arrived
- `[data-ntr-status="warning" | "error"]` — health/alert indicator
- `var(--ntr-sys-accent)` — your System's accent color from `system.ntr.yaml`
