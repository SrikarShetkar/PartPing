# PartPing — Architecture

> Phase 3&4 update: AI extraction (`backend/src/services/ai/`), inventory
> normalization/ingestion (`backend/src/services/import/`) and the deterministic
> compatibility + economics matching engines
> (`backend/src/services/matching/`) are layered on top of the Phase 2 services.
> New endpoints: `POST /api/ai/extract-request`,
> `GET /api/requests/:id/matches`, `POST /api/inventory/import/preview|confirm`,
> `GET /api/inventory/import/history`. Gemini credentials live only in the
> backend; extraction treats all input as untrusted data; the compatibility
> engine is pure, deterministic and reason-coded. See the README API section and
> `docs/phase-3-verification.md`.
>
> Phase 2 update: this document describes the original Phase 1 architecture.
> Phase 2 layered Supabase persistence and business logic on top; see
> `database/README.md`, `docs/phase-2-verification.md` and the README for the
> current data model, transactional reservation functions and API surface.

## 1. Product scope

PartPing is an industrial spare-part discovery and exchange platform. It addresses
**the missing spare part**: a stopped line, an imperfect inventory record, and a
nearby supplier who may already stock the component.

Phase 1 delivers the application foundation and the complete frontend design. It
does not persist data, call AI providers, contact suppliers or render a real map.

| Capability | Phase 1 status | Where |
| --- | --- | --- |
| Application shell, routing, role demo | Implemented | `frontend/src/components/layout`, `src/pages` |
| Command Center with synthetic data | Implemented | `src/pages/DashboardPage.tsx` |
| Emergency request intake + rule-based preview | Implemented (no AI) | `src/pages/NewRequestPage.tsx` |
| Supplier ranking with downtime-adjusted cost | Implemented locally | `src/features/matches/costEngine.ts` |
| Inventory table, upload dropzone, normalization review | UI only | `src/pages/InventoryPage.tsx` |
| Reservation states and expiry countdown | UI only | `src/pages/ReservationsPage.tsx` |
| Impact analytics (measured vs estimated) | UI with synthetic series | `src/pages/AnalyticsPage.tsx` |
| Express API foundation, health, validation | Implemented | `backend/src` |
| PostgreSQL schema and seed | Authored, not applied | `database/` |
| Database persistence, auth, AI, maps, supplier APIs | Not implemented | Phase 2–4 |

## 2. System context

```
┌──────────────────────────────┐        ┌──────────────────────────────┐
│  React 19 SPA (Vite)         │  HTTP  │  Express 5 API (TypeScript)  │
│  - demo data module          │ ─────► │  - health endpoints          │
│  - cost engine (pure TS)     │ /api/* │  - Zod validation foundation │
│  - Recharts analytics        │        │  - structured errors         │
└──────────────────────────────┘        └──────────────┬───────────────┘
                                                       │ (Phase 2)
                                              ┌────────▼───────────────┐
                                              │ Supabase PostgreSQL    │
                                              │ schema + RLS (no       │
                                              │ policies yet)          │
                                              └────────────────────────┘
```

The frontend never calls the API in Phase 1. `src/services/api.ts` is a typed
client scaffold (`VITE_API_BASE_URL`) that Phase 2 routes will use; no provider
integration is mocked.

## 3. Frontend architecture

```
src/
├── components/
│   ├── ui/          Button, Badge, Panel, Field, Notice, Tabs, Table, Modal, StatCard…
│   ├── layout/      AppShell, Sidebar, RoleSwitcher, NotificationsMenu
│   ├── logo/        PartPingLogo (SVG)
│   ├── requests/    RequestsTable (desktop table + mobile cards)
│   ├── matches/     OfferCard, SupplierComparisonTable, CostFormulaBar, MatchMap
│   ├── inventory/   ImportDropzone, ImportHistory, NormalizationReview
│   └── dashboard/   ActivityFeed, QuickActions, supplier panels
├── features/
│   ├── matches/     costEngine.ts (pure ranking math)
│   ├── requests/    schema.ts (Zod), extraction.ts (rule-based), status.ts
│   └── role/        RoleContext + useRole (demo role switcher)
├── hooks/           useNow, useOutsideClick
├── services/        api.ts (typed client scaffold)
├── types/           domain contracts
├── utils/           cn, format (INR, dates, durations)
├── data/            demo.ts — synthetic dataset, clearly labelled
└── pages/           eight routes
```

### Routing

| Route | Page | Notes |
| --- | --- | --- |
| `/dashboard` | Command Center | KPI strip, critical alert, recent requests, network, activity |
| `/requests` | Emergency Requests | Search, urgency filter, status tabs, demo CSV export |
| `/requests/new` | New Emergency Request | Zod-validated form, rule-based extraction preview, warnings |
| `/matches` | Smart Matches | Slider-driven ranking, alternatives, incompatible warnings, map schematic |
| `/inventory` | Inventory Hub | Table, filters, import dropzone, history, normalization review |
| `/reservations` | Reservations | Status tabs, expiry countdown, action states |
| `/analytics` | Impact Analytics | Measured vs estimated metrics, three charts, methodology |
| `/settings` | Settings | Workspace defaults, integration status, build info |

`/` redirects to `/dashboard`. Unknown routes render a designed 404 page. An
`ErrorBoundary` wraps the router with a reload fallback.

### Cost model

```
Total estimated cost = unit price × quantity
                     + delivery cost
                     + delay hours × production loss per hour
```

- `delay hours` equals the supplier's quoted delivery time. The model assumes the
  line stays down until the part arrives. This is a **demonstration assumption**,
  documented in the UI, not a supplier commitment.
- Only `exact` offers are ranked by default. `alternative` offers require an
  explicit operator opt-in; `incompatible` offers are never ranked and cannot be
  reserved. Bearing variants are never assumed interchangeable.
- The slider recomputes every offer, so ranking can flip between a cheap distant
  supplier and a fast local one as the production-loss rate changes.
- The leading offer's arithmetic is printed in the formula bar for auditability.

### Demo data

`src/data/demo.ts` contains all records. Timestamps are generated relative to
page load so expiry countdowns and "time ago" labels stay coherent. The data is
fictional: Ashford Packaging (Pune/Chennai), Meridian Fabrication (Ahmedabad),
and five fictional suppliers. Every data page shows a "Demonstration data"
banner; the dashboard KPI cards say "synthetic" or "Estimated".

### State

- Role switcher and sidebar collapse persist in `localStorage`; both are
  presentation state, not authentication.
- Notifications, normalization approvals and staged request drafts are component
  state only. Reloading resets them.
- No global store is used; the domain is small enough for local state plus pure
  functions.

## 4. Backend architecture

```
backend/src/
├── config/env.ts          Zod-validated environment
├── middleware/
│   ├── errorHandler.ts    { error: { code, message, details?, requestId } }
│   ├── notFound.ts        structured 404
│   └── validate.ts        validateBody / validateQuery / validateParams
├── controllers/health.controller.ts
├── services/health.service.ts
├── routes/                /health, /api/health
├── utils/                 HttpError, asyncHandler, logger
├── app.ts                 createApp() — shared by server and tests
└── server.ts              listener, graceful shutdown
```

Middleware order: security headers → CORS → JSON (1 MB) → request id → request
logger → routes → 404 → error handler.

### Health contract

`GET /health` and `GET /api/health` return:

```json
{
  "status": "ok",
  "service": "partping-api",
  "version": "0.1.0",
  "environment": "development",
  "timestamp": "2026-12-18T06:27:08.883Z",
  "uptimeSeconds": 1,
  "checks": {
    "api": { "status": "ok", "detail": "HTTP foundation responding" },
    "database": { "status": "not_configured", "detail": "Supabase PostgreSQL integration is scheduled for Phase 2" },
    "aiExtraction": { "status": "not_configured", "detail": "AI extraction is scheduled for Phase 3" }
  }
}
```

The HTTP service reports `ok`; unavailable dependencies are reported
individually rather than hidden.

### Error contract

| Status | Code | When |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Malformed JSON body |
| 404 | `NOT_FOUND` | No route matched |
| 422 | `VALIDATION_ERROR` | Zod schema rejected body/query/params, with field details |
| 500 | `INTERNAL_ERROR` | Unexpected error; message hidden in production |

Every error response includes the `X-Request-Id` value.

### Environment

`PORT`, `NODE_ENV`, `CORS_ORIGINS` (comma separated), `LOG_LEVEL`,
`SERVICE_VERSION`. Invalid values fail fast at boot with a readable message. No
secrets are required in Phase 1 and none are committed.

## 5. Database design

`database/migrations/0001_foundation.sql` defines factories, supplier profiles,
inventory items, emergency requests, supplier offers, reservations, import jobs
and activity events. UUID keys, `timestamptz`, `numeric(14,2)` money, enums for
statuses, and `updated_at` triggers. RLS is enabled on every table; policies are
deliberately deferred to Phase 2 so they are designed with authentication.

`database/seed/seed.sql` mirrors the frontend demo dataset and is explicitly
fictional.

## 6. Security and honesty constraints

- No API keys, tokens or provider SDKs exist in the repository.
- No route simulates a successful AI call, supplier confirmation or database
  write. Staged requests and reservation briefs are labelled as local-only.
- The frontend does not authenticate; the role switcher is a demonstration view.
- CORS allows the configured origins plus any `http://localhost:*` origin outside
  production.
- Security headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`.

## 7. Phase roadmap

| Phase | Scope |
| --- | --- |
| 1 (this) | Foundation, design system, all screens, cost engine, API health, schema |
| 2 | Supabase persistence, authentication, RLS policies, real request/match/reservation APIs |
| 3 | CSV/Excel ingestion, LLM-assisted extraction and normalization, review workflow |
| 4 | Leaflet/OpenStreetMap supplier map, routing and distance context |
| 5 | Supplier integrations, confirmation webhooks, audit and alerting |

## 8. Known limitations

- All records, prices, distances and metrics are synthetic.
- Currency is INR only; no FX conversion.
- Extraction is rule-based and recognises explicit codes, brands, quantities and
  line references. Ambiguous text stays unresolved rather than guessed.
- Delivery time is used as delay time; real downtime may differ.
- Reservation expiry uses synthetic timestamps and does not block stock.
- Analytics are illustrative series, not aggregates of persisted events.
