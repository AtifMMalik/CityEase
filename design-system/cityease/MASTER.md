# CityEase Design System (`MASTER.md`)

Unified design system synthesizing **Dub** (crisp monochrome short-links list, Display/View controls, struck-through closed items, sidebar usage/SLA meter) and **Corbel** (`@codeandchill/components/corbel-sales-dashboard`: light-first multi-palette switcher, radial goal gauge, 30-day activity heatmap, clean KPI cards) with **UI/UX Pro Max** and **Modern Web Guidance**.

## Live Palette System (`data-palette` on `<html>`, default: `mono`)
| Palette | Canvas | Primary | Accent | Service Bento Tiles |
| :--- | :--- | :--- | :--- | :--- |
| **Mono (default)** | `#FAFAFA` | `#171717` | `#262626` | `#171717`, `#2E2E2E`, `#404040`, `#F1F1F1` |
| **Civic** | `#F6F6F3` | `#162B44` | `#0E7C6B` | `#A84D31`, `#3B6353`, `#162B44`, `#EAE4D7` |
| **Sage** | `#F6F7F5` | `#27473A` | `#3B6B57` | `#6B4E37`, `#3B6B57`, `#27473A`, `#E6ECE8` |
| **Ocean** | `#F5F8FA` | `#0F3D5E` | `#0E7490` | `#9A4A36`, `#0E7490`, `#0F3D5E`, `#E2ECF2` |

All 4 palettes pass **WCAG AA ≥ 4.5:1** contrast across every text/surface/CTA pair.

## Typography
- **Display / Headings:** `Plus Jakarta Sans` (600–800, `-0.025em` tracking, `text-wrap: balance`)
- **UI / Body:** `Inter` (400–600, `16px` base)
- **Data / IDs / Metrics:** `JetBrains Mono` (`tabular-nums` for `cityease/{trackingId}`, metrics, dates, SLA %)

## Signature Components
- **Dub-style Report List** (`ReportsAdminPage.jsx`, `ReportsPage.jsx`, `OverviewPage.jsx`):
  - Stacked short-link row cards with circular category icon, `cityease/{trackingId}` copy button, `↳` title + department destination line, supporter count chip, and status pill.
  - Resolved/rejected items styled subtly with **struck-through IDs** (toggleable via `Display → Strike through closed`).
  - **Card ↔ Rows** layout toggle + **Display** properties popover persisted in `localStorage`.
- **Dub Sidebar SLA Usage Meter** (`AdminLayout.jsx`):
  - Native `<progress class="meter-bar">` displaying live `resolved / total`, `%`, open/late counts, and `Open Queue →` action.
- **Corbel Goal Gauge & Activity Heatmap** (`OverviewPage.jsx`):
  - Semantic native `<progress class="progress-ring">` radial gauge (`conic-gradient` + `background-clip: border-area` + `mask-image` fallback) against an 85% SLA target.
  - 30-day tile density matrix derived directly from live `/api/admin/overview` trend data.
- **Corbel Palette Switcher** (`PaletteSwitcher.jsx`):
  - Accessible from the compact top-bar popover in `AdminLayout` and the Appearance card in `ProfilePage`.
