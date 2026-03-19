# SmartDelete — Frontend

Electron + React + TypeScript desktop app for intelligent photo management. Communicates with the local Python FastAPI backend over HTTP.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Desktop Shell | Electron |
| UI Framework | React 18 + TypeScript |
| Build Tool | Vite |
| State Management | Zustand |
| Data Fetching | React Query (@tanstack/react-query) |
| Charts | Recharts |

## Project Structure

```
frontend/
├── electron/
│   └── main.cjs              # Electron main process (spawns backend)
├── src/
│   ├── main.tsx               # React entry point
│   ├── App.tsx                # App shell (navbar + sidebar + content + footer)
│   ├── store.ts               # Zustand store (active page state)
│   ├── api/
│   │   └── client.ts          # API_BASE constant + fetch wrapper
│   ├── styles/
│   │   ├── colors.ts          # Color constants (never hardcode colors)
│   │   └── global.css         # Global styles, font import
│   ├── components/
│   │   ├── Navbar.tsx         # Top bar: brand title + scan status pill
│   │   ├── Sidebar.tsx        # Left nav: 5 page buttons
│   │   ├── ConfirmModal.tsx   # Reusable delete confirmation dialog
│   │   ├── StatCard.tsx       # Stat display box (value + label)
│   │   ├── SearchBar.tsx      # Text input + search/clear buttons
│   │   ├── PhotoGrid.tsx      # Multi-select responsive photo grid
│   │   ├── ClusterCard.tsx    # 2×2 thumbnail mosaic + label
│   │   ├── DuplicateGroupCard.tsx  # Photo strip with best-pick highlight
│   │   ├── RuleRow.tsx        # Auto-delete rule row with toggle
│   │   └── CarbonPanel.tsx    # Carbon footprint display card
│   └── pages/
│       ├── ScannerPage.tsx    # Add directories, start scans
│       ├── DuplicatesPage.tsx # Review and resolve duplicate groups
│       ├── ClustersPage.tsx   # Browse clusters, semantic search
│       ├── AutoDeletePage.tsx # Manage rules, review pending deletions
│       └── AnalyticsPage.tsx  # Stats, chart, carbon panel
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Setup

### Prerequisites

- Node.js 18+ and npm
- Backend server running on port 8765 (see `backend/README.md`)

### Installation

```bash
cd frontend
npm install
```

## Running

### Development (browser)

```bash
npm run dev
```

Opens at `http://localhost:5173`. Requires the backend running separately.

### Development (Electron app)

```bash
npm run electron:dev
```

Launches the desktop app window. The Electron process also spawns the backend automatically.

### Production Build

```bash
npm run build           # Build frontend assets
npm run electron:build  # Package as Electron app
```

## App Layout

The app uses a fixed three-zone layout that fills 100% of the viewport:

```
┌─────────────────────────────────────────┐
│              NAVBAR  (56px)             │  bg: #0B0C36
├──────────┬──────────────────────────────┤
│          │                              │
│ SIDEBAR  │        MAIN CONTENT          │
│ (155px)  │        bg: #dce3ee           │
│          │        padding: 1.5rem       │
│          │        overflow-y: auto      │
│          │                              │
├──────────┴──────────────────────────────┤
│              FOOTER  (36px)             │  bg: #0B0C36
└─────────────────────────────────────────┘
```

- Only the main content area scrolls
- Navbar and sidebar never scroll
- Footer is decorative only (no content)

## Pages

| Page | Route | Description |
|------|-------|-------------|
| Scanner | `scanner` | Add directories, start/monitor scans |
| Duplicates | `duplicates` | Review near-duplicate photo groups, keep best |
| Clusters | `clusters` | Browse face/semantic clusters, semantic search |
| Auto-Delete | `auto-delete` | Create rules, review pending deletions |
| Analytics | `analytics` | Storage stats, trends chart, carbon footprint |

## Color System

All colors are defined in `src/styles/colors.ts` and must never be hardcoded in components:

| Name | Hex | Usage |
|------|-----|-------|
| `headerFooter` | `#0B0C36` | Navbar/footer background |
| `sidebar` | `#262D48` | Sidebar background |
| `title` | `#88FF96` | Brand text |
| `accent` | `#004B1D` | Primary buttons, active states |
| `contentBg` | `#dce3ee` | Main content background |
| `card` | `#ffffff` | Cards, panels |
| `textDark` | `#1e293b` | Primary text |
| `textSubtle` | `#64748b` | Labels, subtitles |
| `borderDefault` | `#cbd5e1` | Card borders |
| `error` | `#dc2626` | Error indicators |
| `warning` | `#d97706` | Warning badges |

## Typography

- **Font:** 'Share' (Google Font), fallback to system-ui, sans-serif
- **Base line-height:** 1.5
- Applied globally at root level

## API Integration

The API base URL is configured in `src/api/client.ts`:

```typescript
export const API_BASE = 'http://localhost:8765';
```

All API calls use the `apiFetch()` wrapper which handles JSON headers and error parsing. React Query manages caching and refetching.

## Key Conventions

- **Colors** — Always import from `styles/colors.ts`. Never use hex values directly.
- **Destructive actions** — Always show `ConfirmModal` before calling delete APIs.
- **API_BASE** — Always reference the constant from `api/client.ts`.
- **State** — Page navigation via Zustand (`store.ts`). Server data via React Query.
- **Styling** — Inline styles using the color constants. No CSS modules or styled-components.

## Components Reference

| Component | Props | Description |
|-----------|-------|-------------|
| `Navbar` | — | Brand title + scan status pill (auto-polls) |
| `Sidebar` | — | 5 nav buttons, highlights active page |
| `ConfirmModal` | `title, body, onConfirm, onCancel` | Blocking confirmation dialog |
| `StatCard` | `value, label` | Single stat display box |
| `SearchBar` | `placeholder, onSearch, onClear, hasResults` | Search input with submit |
| `PhotoGrid` | `photos, selectedIds, onToggle` | Multi-select photo grid |
| `ClusterCard` | `label, photoCount, thumbnailIds, onClick` | 2×2 mosaic cluster card |
| `DuplicateGroupCard` | `groupIndex, photos, onResolve, onSkip` | Duplicate group with actions |
| `RuleRow` | `id, category, delayDays, isActive, onToggle, onEdit, onDelete` | Rule row with toggle |
| `CarbonPanel` | `carbonGrams` | Carbon footprint stat card |
