# PartPing — Design System (Phase 1)

## 1. Brand

**PartPing** — *Find the part. Restart production.*

The visual language is an industrial operations platform: dense, calm and
auditable. It should feel closer to a plant control room than a marketing site.
Data density is high, ornament is low, and every number is traceable to a
labelled source.

## 2. Logo

A pure SVG mark built from three ideas:

1. A **hexagon** — the silhouette of a fastener, the industrial component at the
   heart of the product.
2. A **teal core with a navy centre** — the part itself and the plant that needs
   it.
3. **Amber ping arcs** — location discovery and the signal sent to the network.

The wordmark uses `Part` in navy/white and `Ping` in amber, with a small
uppercase descriptor "SPARE PART NETWORK" beneath. The mark works at 16 px and
is also used as the favicon.

## 3. Palette

| Token | Hex | Use |
| --- | --- | --- |
| Navy 950 | `#0A1220` | Overlays, deepest surfaces |
| Navy 900 | `#101C2B` | Sidebar, primary text, dark buttons |
| Navy 800 | `#17253A` | Sidebar hover, dark surfaces |
| Navy 700 | `#22334C` | Secondary dark surfaces |
| Amber | `#F59E0B` | Primary action, active indicator, ping arcs |
| Amber deep | `#B45309` | Amber text on light backgrounds |
| Teal | `#0D9488` | Success, measured metrics, links |
| Teal deep | `#0F766E` | Teal text |
| Slate | `#F1F5F9` | Page background, table header fills |
| Critical | `#DC2626` | Critical urgency, incompatible parts, errors |
| White | `#FFFFFF` | Cards, inputs, top bar |

Rules:

- Amber is reserved for the primary action and active navigation. It is never
  used decoratively.
- Teal means verified, measured or available. Red means stopped, critical or
  incompatible.
- Slate is the default background; cards stay white with a hairline border.
- No gradients except the schematic map grid and subtle scroll shadows.

## 4. Typography

**Inter Variable** is bundled locally through `@fontsource-variable/inter` so the
interface renders identically offline.

| Role | Size | Weight | Notes |
| --- | --- | --- | --- |
| Page title | 24 px | 600 | `tracking-tight` |
| Section title | 14 px | 600 | Card and panel headers |
| Body | 13 px | 400 | Tables, descriptions |
| Label | 11–12 px | 500–600 | Form labels, table headers |
| Eyebrow | 11 px | 600 | `0.14em` uppercase tracking, slate |
| Micro | 10–11 px | 400–500 | Hints, timestamps, captions |

Part numbers, prices and quantities use `font-mono` and `tabular-nums` so
columns align and codes are unmistakable. Body text is never justified.

## 5. Spacing, radius, elevation

- 4 px base spacing scale; page padding 16 px mobile → 24 px tablet → 32 px desktop.
- Card radius 8 px (`rounded-lg`), control radius 6 px (`rounded-md`), badges 2 px.
- Elevation is restrained: `shadow-card` (1–2 px hairline shadow) for surfaces,
  `shadow-panel` only for popovers and modals.
- Borders are 1 px `slate-200`; dividers inside panels are `slate-100`.
- Maximum content width 1440 px, centred.

## 6. Layout

- **Sidebar**: fixed, 264 px expanded / 72 px collapsed, navy 900. Sections:
  Operations, Network, Insights, System. Active item has a 2 px amber indicator,
  amber icon and `white/7` fill. Collapse state persists.
- **Top bar**: 64 px, white with a hairline bottom border. Left: mobile menu and
  breadcrumbs. Right: demo-workspace chip, role switcher, notifications.
- **Page**: eyebrow → title → one-sentence description → actions. A demonstration
  banner follows on every data page.
- **Grid**: KPI rows 1 / 2 / 4 columns; content splits 2:1 on `xl`; tables scroll
  horizontally below their minimum width and switch to cards on mobile where it
  matters.
- **Footer**: product line plus a synthetic-data reminder.

## 7. Components

| Component | Purpose |
| --- | --- |
| `Button` | primary / secondary / ghost / danger / dark; sm / md / lg |
| `Badge` | neutral / amber / teal / red / navy / outline, optional status dot |
| `Panel` | white card with optional eyebrow, title, action, header border |
| `StatCard` | label, large tabular value, icon tile, hint, measured/estimated badge |
| `Field` | label, input/textarea/select, hint, error with `aria-invalid` |
| `Notice` | info / warning / critical / success inline banner |
| `DemoBanner` | persistent synthetic-data disclosure |
| `Tabs` | status filters with real counts |
| `Table` | fixed-layout table with explicit column widths and scroll container |
| `Modal` | labelled dialog, Escape to close, body scroll lock, sticky footer |
| `EmptyState` | icon, title, description, optional action |
| `ErrorBoundary` | route-level fallback with reload |

## 8. States

- **Loading**: reserved for Phase 2 API calls; skeleton styles are not faked.
- **Empty**: designed panels explain why nothing is shown and what unlocks it.
- **Error**: inline notices for expected problems, structured API errors later.
- **Demo**: every synthetic surface is labelled. No mock statistic is presented
  as a live result.

## 9. Accessibility

- All controls are reachable by keyboard with visible `focus-visible` rings.
- Form inputs have associated labels, hints and `role="alert"` errors.
- Dialogs use `role="dialog"`, `aria-modal`, labelled titles and Escape handling.
- Navigation marks the current page with `aria-current="page"`.
- Status is conveyed by text and dot, never colour alone.
- Charts include text summaries and the analytics page documents its method.
- `prefers-reduced-motion` disables transitions and animation.

## 10. Motion

Motion is limited to 150–200 ms colour, width and transform transitions. The only
ambient animation is the small status pulse in the sidebar, which respects the
reduced-motion preference. No page-level reveals, parallax or decorative charts.

## 11. Anti-patterns avoided

No oversized hero, no purple gradient, no glassmorphism, no emoji icons, no
generic illustration, no rounded-3xl cards, no meaningless sparklines, and no
success animation for a transaction that did not happen.
