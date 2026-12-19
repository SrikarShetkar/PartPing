# PartPing — Phase 1 Verification

Verified on 2026-12-18 (Asia/Calcutta) in the build sandbox.

## Environment

| Tool | Version |
| --- | --- |
| Node.js | v24.23.0 |
| npm | 11.21.3 |
| TypeScript | 5.9.3 |
| Vite | 7.3.8 |
| Express | 5.1.0 |
| Browser used for route checks | Chromium 143 (Playwright 1.57) |

## Frontend

Run from `PartPing/frontend`:

```bash
npm install
npm run typecheck
npm run lint
npm run build
npm run preview   # serves dist on http://localhost:4173
```

Actual results:

| Check | Result |
| --- | --- |
| `npm run typecheck` (`tsc -b`) | Passed, no errors |
| `npm run lint` (`eslint .`) | Passed, 0 errors, 0 warnings |
| `npm run build` | Passed in 4.25 s |
| Output | `index` 440.63 kB (129.03 kB gzip), `charts` 457.22 kB (130.70 kB gzip), `vendor` 52.26 kB (18.50 kB gzip), CSS 47.71 kB (8.95 kB gzip) |

## Backend

Run from `PartPing/backend`:

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
npm run dev        # or: npm start (after build)
```

Actual results:

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed, no errors |
| `npm run lint` | Passed, 0 errors, 0 warnings |
| `npm test` | 8 tests, 8 passed, 0 failed (717 ms) |
| `npm run build` | Passed, emitted `dist/` |

Tests cover:

1. `GET /health` returns a 200 status payload with `checks.database.status = not_configured`.
2. `GET /api/health` returns the same payload with JSON content type.
3. Health responses carry an `X-Request-Id` header.
4. Unknown routes return a structured 404 with `code: NOT_FOUND`.
5. Valid request bodies are parsed and forwarded by the Zod middleware.
6. Invalid bodies return 422 with field-level details.
7. Query validation rejects missing parameters.
8. Malformed JSON returns 400 `BAD_REQUEST` instead of a 500.

### Health check (live server)

`npm run dev` started the API on port 4000. `curl -i http://localhost:4000/health`
returned:

```
HTTP/1.1 200 OK
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: no-referrer
X-Request-Id: 8e8bb260-cedd-4dd4-911e-88032d9d25bf
Content-Type: application/json; charset=utf-8

{"status":"ok","service":"partping-api","version":"0.1.0","environment":"development",
 "timestamp":"2026-12-18T06:27:08.883Z","uptimeSeconds":1,
 "checks":{"api":{"status":"ok","detail":"HTTP foundation responding"},
 "database":{"status":"not_configured","detail":"Supabase PostgreSQL integration is scheduled for Phase 2"},
 "aiExtraction":{"status":"not_configured","detail":"AI extraction is scheduled for Phase 3"}}}
```

## Route verification

The production build was served with `vite preview` and every route was loaded in
Chromium at 1440 × 900. Each check asserted the page heading, no horizontal
overflow, loaded Inter font and zero console errors.

| Route | HTTP | Heading | Overflow | Console errors |
| --- | --- | --- | --- | --- |
| `/dashboard` | 200 | found | none | 0 |
| `/requests` | 200 | found | none | 0 |
| `/requests/new` | 200 | found | none | 0 |
| `/matches` | 200 | found | none | 0 |
| `/inventory` | 200 | found | none | 0 |
| `/reservations` | 200 | found | none | 0 |
| `/analytics` | 200 | found | none | 0 |
| `/settings` | 200 | found | none | 0 |
| `/does-not-exist` | 200 (SPA) | designed 404 | none | 0 |

Mobile checks at 390 × 844: `/dashboard` and `/matches` render without horizontal
overflow; the requests table switches to a card list below 640 px.

Screenshots were reviewed at full resolution for the dashboard, matches,
inventory, reservations, analytics, request intake and mobile layouts. Defects
found during review (table column widths, a nested header row, chart axis labels,
mobile overflow from a table wrapper) were fixed and re-verified.

## Manual interaction checks

Automated with Playwright against the production build (`scripts/check_interactions.py`):

| Interaction | Result |
| --- | --- |
| Initial ranked offers on Smart Matches | 3 rows |
| Include unverified alternatives | 4 rows, alternative badge shown |
| Production-loss slider set to ₹0 | Leading offer becomes Meridian at ₹5,160 (was Bearing House at ₹2,46,150 with ₹1,20,000/hr) |
| Reserve action | Opens a non-binding brief; "Request reservation" is disabled; copy action available |
| Role switch to Supplier Desk | Dashboard shows "Incoming demand" |
| Request form with a valid description | Extracts `6205-2RS C3`, stages a draft, shows "No database record was created" |
| Inventory → Import history | `inventory-export-nov.csv` listed |
| Inventory → Normalization review | Raw description and parsed fields shown |
| CSV upload | File held in browser memory, no upload |
| Reservations → Expiring soon | 1 row (RES-1202) |
| Requests → Closed filter | 1 row (REQ-2414) |
| Analytics labels | 5 "Measured" badges, 1 "Estimated" badge |
| Settings save | "Applied to this demo session only" |
| Unknown route | Designed 404 page |
| Mobile navigation (390 px) | Drawer opens, link navigates to `/inventory` |
| Page errors across the flow | 0 |

A defect found during this check — the mobile drawer closing immediately because
its close callback changed identity on every render — was fixed with
`useCallback` and re-verified.

Screenshots were reviewed at full resolution for the dashboard, matches,
inventory, reservations, analytics, request intake and mobile layouts. Defects
found during review (table column widths, a nested header row, chart axis labels,
mobile overflow from a table wrapper, unsorted offer cards) were fixed and
re-verified.

## Not verified / out of scope

- No database is connected; the SQL migration was not executed against a live
  PostgreSQL instance in this sandbox.
- No AI provider, map provider or supplier API was called.
- No authentication or authorization exists.
- Cross-browser testing was limited to Chromium; no Safari or Firefox run.
