# NTR-OS Canonical Page Archetypes

Pick **one** archetype per view before writing JSX so every screen has clear directional flow, a disciplined CSS Grid, consistent outer rails, and strict sibling height parity.

---

## Shared Spatial CSS Foundation

Include these reusable grid & alignment utilities inside your scoped `useNtrSystemStyles(...)` sheet so sibling controls and cards obey exact geometry without ad-hoc pixel hacks:

```css
.sys-page {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  max-width: 1360px;
  width: 100%;
  margin: 0 auto;
  padding: 24px 28px;
}

/* Horizontal control bar: guarantees identical vertical centering & height parity */
.sys-control-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

/* Labeled inline form row: aligns buttons with the input box, NOT the label above it */
.sys-inline-form-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 12px;
}

/* 12-column responsive grid with equal-height stretched rows */
.sys-grid-12 {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 16px;
  align-items: stretch;
}

/* Equal-height card container: pushes footers to the exact same bottom baseline */
.sys-card {
  height: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  border-radius: var(--radius-surface, 16px);
  border: 1px solid var(--border);
  background: var(--surface);
  overflow: hidden;
}

.sys-card-body {
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
}

.sys-card-footer {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

@media (max-width: 900px) {
  .sys-page { padding: 16px; gap: 16px; }
  .sys-grid-12 { grid-template-columns: minmax(0, 1fr); }
  .sys-inline-form-row { grid-template-columns: minmax(0, 1fr); align-items: stretch; }
}
```

---

## Archetype 1: Operational List / DataGrid (`list-grid`)
**Best for:** Tickets, orders, records, directories, logs, queues.
- **Chrome:** `useNtrTopbar({ canvas: "flush", breadcrumbs, search, actions: [onePrimaryAction], subbar: [segmentedView, selectFacets] })` + `useNtrSelectionBar(...)` for bulk actions + `useNtrInspectorRail(...)` for row preview/details.
- **Canvas:** Full-bleed `<NtrDataGrid fillHeight />` directly inside the flush canvas (zero outer card wrapper, zero double scrollbars).
- **Flow:** Topbar search/filters (left) → single primary CTA (right) → edge-to-edge data grid → optional right inspector rail on row selection.
- **Alignment rule:** Every topbar/subbar control uses the Shell's managed primitives (guaranteed height parity); table numeric columns use `font-variant-numeric: tabular-nums`; action columns right-align cleanly.

---

## Archetype 2: Entity Detail + Context Rail (`entity-detail`)
**Best for:** Single record view (project, contract, ticket, invoice, document).
- **Chrome:** `useNtrTopbar({ breadcrumbs, actions: [secondaryMenu, onePrimaryAction], presence })` + `useNtrInspectorRail(...)` for properties/metadata (OR an asymmetric 2-column grid `minmax(0, 1fr) 320px` when metadata must stay permanently visible).
- **Flow (Left → Right, Top → Bottom):**
  1. Compact header band: `<h1>` title + status `<NtrBadge />` + key meta (`<NtrPrincipalChip />`, timestamp) aligned on one baseline.
  2. Primary content area (`<NtrRichTextEditor />` / core record sections).
  3. Cross-system integrations (`<NtrEntitySlots urn={entity.urn} />`, `<NtrActivityTimeline />`).
  4. Right rail (`320px` fixed on desktop, stacked below on `< 960px`): structured key/value properties using consistent `12px` vertical rhythm.
- **Alignment rule:** Keep metadata key/value rows on a strict 2-column grid (`112px minmax(0, 1fr)`) with `align-items: center` so every label and interactive value pill/picker shares the exact same left vertical rail.

---

## Archetype 3: KPI / Metrics Overview (`kpi-overview`)
**Best for:** System home/overview screens, analytics, operational health.
- **Chrome:** `useNtrTopbar({ breadcrumbs, subbar: [timeframeSegmentedControl], actions: [exportOrCreate] })`.
- **Flow:**
  1. **Row 1 (KPI Strip):** CSS Grid `repeat(auto-fit, minmax(220px, 1fr))` (typically 3–4 `<NtrMetricCard />` items) — **all equal height**, tabular numerals, zero extra borders inside cards.
  2. **Row 2 (Asymmetric Primary Visual + Secondary List):** 12-column grid with an `8fr / 4fr` split (`grid-column: span 8` for primary `<NtrLineChart />` or `<NtrDataGrid />`; `grid-column: span 4` for actionable queue/alerts). Never stack two identical 3-card rows back-to-back.
- **Alignment rule:** KPI strip and Row 2 share the exact same `.sys-page` outer left/right edges; cards in Row 2 share `height: 100%` so their top and bottom borders align cleanly.

---

## Archetype 4: Form / Configuration Stack (`form-settings`)
**Best for:** System settings, entity creation/editing pages, integration setup.
- **Chrome:** `useNtrTopbar({ breadcrumbs, actions: [savePrimaryButton] })` (or a clean sticky form footer bar with `Cancel` (`ghost`) + `Save` (`primary`) right-aligned).
- **Flow:** Single focused column (`max-width: 720px`) grouped into logical sections separated by `24px` vertical gap and a subtle `1px solid var(--border-subtle)` divider — never a sprawling 3-column field soup.
- **Alignment rule:**
  - Two related short fields side-by-side (e.g., First/Last name, Currency/Amount) use `display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start;`, with identical input height (`md` = 36px) and matching top-aligned labels.
  - Inline input + action button (e.g., Webhook URL + Copy/Test button) uses `.sys-inline-form-row` (`align-items: end`) with **matching `size="md"`** on both input and button.
  - Toggle/switch rows use `display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 0;`.
