# PartPing database (Phase 2)

Supabase PostgreSQL is the persistent store. The backend connects with the
service-role key (which bypasses Row Level Security); the frontend never
accesses the database directly.

## Contents

| File | Purpose |
| --- | --- |
| `migrations/0001_foundation.sql` | Superseded Phase 1 schema, kept for history. `0002` drops these tables if present. |
| `migrations/0002_phase2_schema.sql` | The real schema: organizations, parts, inventory, emergency_requests, supplier_offers, reservations, inventory_imports, activity_logs; constraints, indexes, triggers, transactional reservation functions, RLS. |
| `seed/seed.sql` | Idempotent fictional demonstration dataset (Nagpur industrial areas). |

## Applying

```bash
psql "$SUPABASE_DB_URL" -f database/migrations/0002_phase2_schema.sql
psql "$SUPABASE_DB_URL" -f database/seed/seed.sql   # optional demonstration data
```

In the Supabase dashboard SQL editor, paste the files in the same order.

The seed uses fixed UUIDs with `ON CONFLICT DO NOTHING`, so it can be re-run
safely.

## Security model

- Every table has Row Level Security **enabled with no policies**, so the
  anonymous/authenticated keys are denied all access.
- The Express backend uses the `service_role` secret, which bypasses RLS. That
  key must never ship to the frontend.
- Organization selection in the UI is a demonstration scope, not an
  authorization boundary.

## Modeling notes

- `inventory.quantity_available` is physical on-hand stock; free stock is
  `quantity_available - quantity_reserved`. `quantity_reserved` changes only
  through the reservation functions.
- `parts.normalized_part_number` is an uppercase, separator-normalized form used
  for duplicate detection and search. Different variants (6205-2RS vs 6205-ZZ)
  are separate catalog rows and are never assumed interchangeable.
- `supplier_offers.compatibility_status` (`exact`, `potential_alternative`,
  `incompatible`, `insufficient_information`) drives how the UI groups offers.
- `reservations.supplier_offer_id` is UNIQUE — the same offer can never be
  allocated twice.
- `emergency_requests` keeps `raw_description` for Phase 3 AI extraction while
  structured fields drive matching today.
- Money columns use `numeric(14,2)`; the demo dataset is denominated in INR.
- `activity_logs` is append-only.

## Transactional functions

| Function | Behaviour |
| --- | --- |
| `reserve_inventory(request_id, inventory_id, requester_org, supplier_org, quantity, unit_price, supplier_offer_id?, expires_at?)` | Locks the inventory row, verifies free stock, inserts the reservation, increments `quantity_reserved` and writes an activity log atomically. Raises `INSUFFICIENT_STOCK: …` when stock is short. |
| `cancel_reservation(id)` | Moves a pending/active hold to `cancelled` and releases the stock in the same transaction. |
| `confirm_reservation(id)` | Marks a hold confirmed (stock stays held); does not auto-approve anything upstream. |
| `expire_reservations()` | Bulk-expires every stale hold and releases its stock; safe to run repeatedly (cron-friendly). |
| `dashboard_summary(organization_id?)` | Single-round-trip counts for the Command Center; no economic figures are fabricated. |
