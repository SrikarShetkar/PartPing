# PartPing source review — 2026-12-19

## Scope
Reviewed uploaded project archive for repository hygiene, architecture, implementation readiness, and security risks. This is a static review, **not a passed test report**: npm dependency installation was blocked by the execution environment's inaccessible npm registry, so lint/build/tests were not independently completed here.

## Good foundations
- Separate React + Vite UI and Express + TypeScript API, with schemas and service boundaries.
- Supabase service-role and Gemini key used on backend only, by design.
- Test suites for extraction, parsing, compatibility, economics, validation, and API behavior.
- Defensive file-size/row-count limits, schema validation, explicit unconfigured-service errors, and economic cost assumptions clearly marked.
- Sample environment templates and SQL migrations included; no obvious hardcoded production API keys found in the scanned source.

## Risks and unfinished functionality
1. **Critical before a real multi-tenant deployment:** no authentication or authorization checks in the Express routes. Organization and role switchers only simulate identity. The server uses a Supabase service-role key that bypasses RLS, so unrestricted API endpoints could expose or mutate other organizations' data. Demo only until server-side auth and organization-level access checks are built.
2. **Not yet demonstrated live:** database migrations, Supabase API calls, and Gemini extraction require credentials/services. Documentation says these were not exercised in the source build environment.
3. **Reservation lifecycle incomplete:** read-only reservation UI; backend service functions exist but create/confirm/cancel routes are not yet exposed.
4. **Non-live output:** analytics contain illustrative data, maps are schematic, and delivery time/cost may use explicit assumptions, not routing or confirmed quotations.
5. **Uploaded image verification:** MIME type is checked but bytes/content are not independently verified. Treat user uploads as untrusted; consider file signature validation before production use.
6. **Operations:** no deployed hosting configuration is supplied; production needs backend hosting, database setup, proper CORS origins, rate limiting, request authorization, audit logging, and key management.

## Repository hygiene changes
- Expanded `.gitignore` to exclude all `.env.*` local credentials while preserving example files.
- Added GitHub Actions workflow to run frontend/backend lint/build and backend tests on pushes and PRs.

## Test status
- Static inspection: completed.
- Secret-pattern scan: no obvious keys found; this is not proof of absence.
- npm ci, lint, typecheck, build and tests: **not verified here** because dependency retrieval did not complete.
