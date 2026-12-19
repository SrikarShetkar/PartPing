# PartPing

**Find the part. Restart production.**

PartPing is an industrial spare-part discovery and emergency procurement platform. When a critical spare part fails, nearby factories, dealers and repair shops may already have it — but their records live in spreadsheets, handwritten registers and free-text descriptions. PartPing normalizes that inventory, captures structured emergency requests, classifies technical compatibility deterministically, and ranks suppliers by downtime-adjusted economic cost.

This repository contains **Phase 3 & 4: AI extraction, inventory normalization and intelligent matching** on top of the Phase 2 database-driven application.

## What is implemented (Phase 3 & 4)

- **Gemini AI extraction** — `POST /api/ai/extract-request` turns a free-text downtime description (and optionally a photo of a part label) into a structured, unit-normalized specification with evidence quotes, missing-field lists and ambiguity flags. Official `@google/genai` SDK, backend-only credentials, structured JSON responses validated with Zod, request timeouts, bounded retries, and explicit error classes (`AI_NOT_CONFIGURED`, `AI_RATE_LIMITED`, `AI_TIMEOUT`, `AI_MALFORMED_RESPONSE`, `AI_PROVIDER_ERROR`, `AI_MODEL_UNAVAILABLE`). Unknown values come back as `null` — never invented — and manual structured entry is always available as a fallback. The description is treated as untrusted data, not instructions.
- **Intelligent inventory ingestion** — `POST /api/inventory/import/preview` and `POST /api/inventory/import/confirm`. Deterministic CSV/XLSX parsing (papaparse, read-excel-file) with file-size and row-count limits; inconsistent column names mapped through alias tables (Gemini assists only when headers are ambiguous); descriptions normalized into the part catalog with variant suffixes preserved (`SKF brg 6205 2RS` → `6205-2RS`); quantities and prices parsed but never invented; in-file and catalog duplicate detection; rejected rows with reasons; original records preserved; a review table with edits before anything is written; idempotent confirmation (retrying a completed import writes nothing).
- **Deterministic compatibility engine** — category-specific rule tables for bearings, proximity sensors, V-belts and solenoid valves. Every candidate is classified as **exact**, **potential alternative**, **incompatible** or **insufficient information**, with structured reason codes, field-by-field comparisons, unit conversion (mm↔inch, voltage ranges, port fractions) and human-readable explanations. Part numbers are parsed for meaning (series, seal suffix, clearance, belt section/length). Textual similarity is only used for candidate retrieval, never as proof of compatibility. Manufacturer requirements are respected; alternatives are never auto-approved.
- **Smart supplier discovery** — `GET /api/requests/:id/matches` retrieves candidate inventory from nearby organizations (requester's own stock excluded), computes straight-line Haversine distances (labelled as approximations), validates free stock, and prefers supplier-provided delivery estimates from recorded offers. When no estimate exists, a **clearly labelled configurable planning assumption** is used; without coordinates the supplier is excluded from economic ranking.
- **Downtime-aware economic optimization** — total estimated economic cost = (unit price × quantity) + delivery cost + (delay hours × production loss per hour), with procurement/transport/downtime breakdowns, potential savings and potential downtime reduction vs. the costliest eligible option (always labelled as estimates, never realized savings). Deterministic ranking with documented tie-breaks: total cost → delivery time → distance → verified supplier → fresher stock → exact part number. Inventory freshness and supplier verification are shown as trust indicators instead of invented confidence percentages.
- **Frontend integration** — the Emergency Request page gained an "Analyze Requirement" action with loading/error states, an editable extracted-specification preview, missing-information warnings, optional label-photo upload and manual fallback; the Inventory Hub gained the upload → preview → review → confirm → history flow with original vs. normalized columns and duplicate/issue flags; Smart Matches gained exact/alternatives/incompatible tabs, rich match cards with specification comparison tables, stock freshness indicators, labelled delivery estimates, economic cost breakdowns, Fastest / Lowest Procurement / Lowest Estimated Economic Cost indicators, and a production-loss slider that recalculates the ranking locally with the same formula as the backend.
- **Demonstration scenario** — `npm run demo` in `backend/` runs the full "factory needs two sealed 6205 bearings" story through extraction, review, request construction, compatibility classification, ranking and slider re-ranking against the synthetic Nagpur dataset, with every assumption labelled.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript (strict), Vite 7, Tailwind CSS 4, React Router 7, Lucide React, Recharts 3, Zod 4 |
| Backend | Node.js, Express 5, TypeScript (strict), Zod 4, Supabase JS 2, Google Gen AI SDK (`@google/genai`), Multer 2, Papaparse 5, read-excel-file 9 |
| Database | Supabase PostgreSQL (service-role access from the backend only) |
| AI | Gemini via the official Google Gen AI SDK — credentials exclusively on the backend |
| Tests | Node.js test runner + Supertest (mocked provider suite + skip-gated live-AI and DB integration suites) |

## Repository structure

```text
PartPing/
├── frontend/
│   ├── src/
│   │   ├── components/   ui, layout, dashboard, requests, matches, inventory
│   │   ├── features/     cost engine (client recalc), role + organization contexts
│   │   ├── hooks/        useApi, useNow, useOutsideClick, useDebouncedValue
│   │   ├── services/     typed API client (JSON + multipart)
│   │   ├── types/        API DTOs incl. extraction, import and match reports
│   │   ├── pages/        eight route pages
│   │   └── data/         local demo fragments (notifications, analytics series)
│   ├── package.json
│   └── .env.example
├── backend/
│   ├── src/
│   │   ├── config/       Zod environment schema (Supabase, Gemini, planning, limits)
│   │   ├── schemas/      Zod request schemas for every endpoint
│   │   ├── services/
│   │   │   ├── ai/       gemini.client, extraction, import assist
│   │   │   ├── matching/ specs, part numbers, compatibility engine, economics, matching
│   │   │   ├── import/   file parser, column mapping, row normalizer, import service
│   │   │   └── …         Supabase client and Phase 2 business services
│   │   ├── controllers/  thin HTTP handlers
│   │   ├── routes/      REST routers
│   │   ├── middleware/   errors, 404, validation foundation
│   │   └── utils/        HttpError, parse, logger, asyncHandler
│   ├── scripts/          demo-scenario.ts (end-to-end demonstration)
│   ├── tests/            unit/integration tests (mocked AI, fixtures, skip-gated live suites)
│   ├── package.json
│   └── .env.example
├── database/
│   ├── migrations/       0002_phase2_schema.sql (current schema)
│   ├── seed/             seed.sql (idempotent, fictional Nagpur dataset)
│   └── README.md
├── docs/
│   ├── architecture.md
│   ├── design-system.md
│   ├── phase-1-verification.md
│   ├── phase-2-verification.md
│   └── phase-3-verification.md
├── .gitignore
└── README.md
```

## Quick start

Prerequisites: Node.js 20.11+ (verified with Node 24) and npm.

### Database (required before the API can serve data)

1. Create a Supabase project at <https://supabase.com>.
2. Apply the schema and optional seed:

   ```bash
   psql "$SUPABASE_DB_URL" -f database/migrations/0002_phase2_schema.sql
   psql "$SUPABASE_DB_URL" -f database/seed/seed.sql
   ```

3. From **Project Settings → API**, copy the project URL and the `service_role` secret.
   The service-role key bypasses Row Level Security — it must stay on the backend.

### Backend

```bash
cd PartPing/backend
npm install
cp .env.example .env
# edit .env: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (database)
#            GEMINI_API_KEY + GEMINI_MODEL (AI extraction; optional)
npm run dev
# → PartPing API listening on http://localhost:4000
```

Other backend commands:

```bash
npm run typecheck   # strict TypeScript check
npm run lint        # ESLint
npm test            # 112 tests: unit + mocked-AI + API suites always run;
                    # DB integration and live-Gemini suites skip with reasons
                    # when their credentials are absent
npm run build       # compile to dist/
npm run demo        # end-to-end demonstration scenario (synthetic dataset)
npm start           # run the compiled build
```

### Frontend

```bash
cd PartPing/frontend
npm install
cp .env.example .env.local
npm run dev
# → http://localhost:5173
```

The Vite dev server proxies `/api/*` to `http://localhost:4000`.

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | no (default `4000`) | API port |
| `NODE_ENV` | no (default `development`) | `production` makes Supabase credentials mandatory |
| `CORS_ORIGINS` | no | Comma-separated browser origins |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | for data | Supabase service access (backend only) |
| `GEMINI_API_KEY` | for AI | Gemini API key — backend only; extraction returns a structured 503 without it |
| `GEMINI_MODEL` | no (default `gemini-3.5-flash-lite`) | Any model available to the configured key |
| `GEMINI_TIMEOUT_MS` | no (default `20000`) | Per-attempt timeout |
| `GEMINI_MAX_RETRIES` | no (default `2`) | Bounded retries for 429/5xx/network failures |
| `MATCH_HANDLING_MINUTES` | no (default `45`) | Planning-assumption handling time |
| `MATCH_AVERAGE_SPEED_KMH` | no (default `25`) | Planning-assumption travel speed |
| `MATCH_DELIVERY_BASE_COST` / `MATCH_DELIVERY_COST_PER_KM` | no (default `150` / `25`) | Planning-assumption delivery cost (INR) |
| `IMPORT_MAX_FILE_KB` / `IMPORT_MAX_ROWS` | no (default `2048` / `500`) | Import guard rails |

### Frontend (`frontend/.env.local`)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | no (default `/api`) | API base URL; `/api` uses the Vite proxy |

## API

Phase 2 endpoints (organizations, parts, inventory CRUD, requests, dashboard, activity, offers, reservations) are unchanged. Phase 3 & 4 add:

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/ai/extract-request` | multipart: `description` (required), `image` (optional label photo ≤ 5 MB). Extracts and normalizes the requirement; nothing is persisted. Structured AI errors on failure; manual entry remains the fallback. |
| `GET` | `/api/requests/:id/matches` | Candidate inventory from nearby organizations with compatibility classification, reason codes, field comparisons, distances (straight-line approximations), labelled delivery estimates, stock freshness, economics and the ranked report (alternatives never ranked, incompatibles never recommended). Optional `?lossPerHour=` override. |
| `POST` | `/api/inventory/import/preview` | multipart: `file` (CSV/XLSX ≤ 2 MB / 500 rows) + `organizationId`. Parses and normalizes rows; flags duplicates and missing fields; creates a queued import job; writes no catalog or stock. |
| `POST` | `/api/inventory/import/confirm` | Applies reviewed rows (create/update per row). Idempotent: a completed import re-confirmed returns its summary without writing. |
| `GET` | `/api/inventory/import/history` | Import history with counts and rejected-row reasons. |

Errors are always `{ error: { code, message, details?, requestId } }` with an
`X-Request-Id` header. AI failures map to `503 AI_NOT_CONFIGURED`, `429 AI_RATE_LIMITED`,
`504 AI_TIMEOUT`, `502 AI_MALFORMED_RESPONSE` / `AI_PROVIDER_ERROR` / `AI_MODEL_UNAVAILABLE`.

## Routes

| Route | Screen | Data source |
| --- | --- | --- |
| `/dashboard` | Command Center | `/api/dashboard/summary`, `/api/requests`, `/api/activity`, `/api/organizations` |
| `/requests` | Emergency Requests | `/api/requests` with filters and pagination |
| `/requests/new` | Create Emergency Request | `POST /api/ai/extract-request` (reviewable) + `POST /api/requests` |
| `/matches` | Smart Matches | `GET /api/requests/:id/matches` + local slider recalculation |
| `/inventory` | Inventory Hub | `/api/inventory` CRUD + import preview/confirm/history |
| `/reservations` | Reservations | `/api/reservations` with expiry countdowns |
| `/analytics` | Impact Analytics | Illustrative synthetic series (reporting is Phase 5 scope) |
| `/settings` | Settings | Live `/api/health` integration status |

## Demonstration dataset

The seed script creates fictional organizations around Nagpur — Hingna MIDC,
Butibori MIDC, MIHAN SEZ, Kalmeshwar MIDC, Sitabuldi — with 4 factories, 5
industrial dealers and 3 repair shops. Names, contacts, stock and prices are
invented; nothing represents a verified real supplier. The dataset deliberately
includes similar-looking but incompatible parts (bearing seal and size variants,
valve coil voltages), out-of-stock rows, stale verification dates, records with
missing specification fields, and paper-register sources. The script is
idempotent — fixed UUIDs with `ON CONFLICT DO NOTHING`.

Run `npm run demo` in `backend/` for the end-to-end demonstration scenario
(two sealed 6205 bearings), which exercises the real compatibility and economics
engines against mirrored seed fixtures and prints labelled results.

## Security model

- The frontend never holds Supabase or Gemini credentials and never talks to Supabase or Google directly.
- The backend uses the Supabase service-role key (bypasses RLS) and the Gemini API key exclusively.
- RLS is enabled on every table with no policies, so the anonymous key is denied everything.
- Uploaded documents, descriptions and images are treated as untrusted data; the extraction prompt instructs the model to ignore embedded instructions.
- The organization and role switchers are demonstration mechanisms, not authentication or authorization boundaries.

## Phase status

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Foundation, design system, all screens, API health | Complete |
| 2 | Supabase persistence, schema, transactional reservations, full API, live frontend | Code complete — migration/seed/integration tests prepared but **not applied in the build sandbox** (no Supabase credentials available) |
| 3 & 4 | Gemini extraction, CSV/XLSX ingestion + normalization, compatibility engine, supplier discovery, economic optimization, frontend integration | Code complete — all unit/mocked-AI/API tests pass; **live Gemini and live database calls not exercised in the build sandbox** (no credentials). The map remains the labelled schematic (Leaflet/OSM deferred until the core matching workflow can be verified live). |
| 5 | Supplier workflow, reservations from the UI, reporting | Not started |

See [docs/phase-3-verification.md](docs/phase-3-verification.md) for exact
commands, actual results and the credential blockers.

## Known limitations

- No Supabase project and no Gemini API key exist in the build sandbox, so live database calls and live AI calls were not executed there. Everything is prepared: set the credentials and the skip-gated integration suites (`tests/database.integration.test.ts`, `tests/ai.live.test.ts`) activate automatically. Nothing on this page claims otherwise.
- Delivery estimates for suppliers who have not provided one are labelled planning assumptions (configurable); they are not live traffic data.
- Distances are straight-line (Haversine) approximations from stored coordinates.
- No authentication/authorization; the organization switcher scopes the demo workspace only.
- Currency is INR only.
- Analytics remain illustrative synthetic series (Phase 5 reporting scope).
- Reservations are read-only in the UI; the supplier workflow that creates holds is Phase 5.
- Image-based inventory ingestion (photos of registers) is not implemented; CSV/XLSX ingestion was prioritized per scope.
