/**
 * Database integration tests.
 *
 * These tests exercise the real Supabase integration: connectivity, CRUD,
 * constraints, search, dashboard accuracy and the transactional reservation
 * functions. They are SKIPPED unless SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
 * point at a database with the Phase 2 migrations applied:
 *
 *   psql "$SUPABASE_DB_URL" -f database/migrations/0001_foundation.sql
 *   psql "$SUPABASE_DB_URL" -f database/migrations/0002_phase2_schema.sql
 *   psql "$SUPABASE_DB_URL" -f database/seed/seed.sql
 */
import assert from 'node:assert/strict'
import { after, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.LOG_LEVEL = 'silent'

const dbConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
const dbOnly = { skip: !dbConfigured ? 'Supabase credentials not configured' : false }

const { createApp } = await import('../src/app.js')
const { getSupabase } = await import('../src/services/supabase.js')
const { default: request } = await import('supertest')

const app = createApp()
const suffix = Date.now().toString(36)
const created = {
  organizationIds: [] as string[],
  partIds: [] as string[],
  inventoryIds: [] as string[],
  requestIds: [] as string[],
  offerIds: [] as string[],
  reservationIds: [] as string[],
}

after(async () => {
  if (!dbConfigured) return
  const db = getSupabase()
  await db.from('reservations').delete().in('id', created.reservationIds)
  await db.from('supplier_offers').delete().in('id', created.offerIds)
  await db.from('inventory').delete().in('id', created.inventoryIds)
  await db.from('emergency_requests').delete().in('id', created.requestIds)
  await db.from('parts').delete().in('id', created.partIds)
  await db.from('organizations').delete().in('id', created.organizationIds)
})

async function createTestOrganization(name: string, type: 'factory' | 'dealer' = 'factory') {
  const response = await request(app)
    .post('/api/organizations')
    .send({
      name: `${name} ${suffix}`,
      organizationType: type,
      industrialArea: 'Hingna MIDC',
      address: 'Test Plot, Hingna MIDC, Nagpur',
      latitude: 21.13,
      longitude: 79.05,
      contactEmail: 'test@example.com',
    })
    .expect(201)
  created.organizationIds.push(response.body.id)
  return response.body
}

async function createTestPart(partNumber: string) {
  const response = await request(app)
    .post('/api/parts')
    .send({
      category: 'bearing',
      manufacturer: 'SKF',
      partNumber: `${partNumber}-${suffix}`,
      partName: 'Test bearing',
      specifications: { bore_mm: 25, seal_type: '2RS' },
    })
    .expect(201)
  created.partIds.push(response.body.id)
  return response.body
}

test('database connectivity — organizations table is reachable', dbOnly, async () => {
  const db = getSupabase()
  const { data, error } = await db.from('organizations').select('id').limit(1)
  assert.equal(error, null)
  assert.ok(Array.isArray(data))
})

test('organization creation, retrieval and search', dbOnly, async () => {
  const created = await createTestOrganization('Connectivity Works')

  const fetched = await request(app).get(`/api/organizations/${created.id}`).expect(200)
  assert.equal(fetched.body.name, created.name)
  assert.equal(fetched.body.organizationType, 'factory')

  const searched = await request(app)
    .get(`/api/organizations?search=${encodeURIComponent(created.name)}`)
    .expect(200)
  assert.ok(
    searched.body.data.some((row: { id: string }) => row.id === created.id),
    'created organization should be searchable',
  )
  assert.equal(searched.body.pagination.page, 1)

  const byType = await request(app)
    .get('/api/organizations?organizationType=dealer&pageSize=5')
    .expect(200)
  assert.ok(
    byType.body.data.every((row: { organizationType: string }) => row.organizationType === 'dealer'),
  )
})

test('part creation normalizes the part number and rejects duplicates', dbOnly, async () => {
  const part = await createTestPart('9911-2RS')
  assert.equal(part.normalizedPartNumber, `9911-2RS-${suffix}`.toUpperCase())

  await request(app)
    .post('/api/parts')
    .send({
      category: 'bearing',
      manufacturer: 'SKF',
      partNumber: `9911-2RS-${suffix}`,
      partName: 'Duplicate test',
    })
    .expect(409)
})

test('inventory creation, update and filtering', dbOnly, async () => {
  const organization = await createTestOrganization('Inventory Factory')
  const part = await createTestPart('9912-2RS')

  const createdInventory = await request(app)
    .post('/api/inventory')
    .send({
      organizationId: organization.id,
      partId: part.id,
      quantityAvailable: 12,
      unitPrice: 1500,
      sourceType: 'manual',
    })
    .expect(201)
  created.inventoryIds.push(createdInventory.body.id)
  assert.equal(createdInventory.body.quantityFree, 12)
  assert.equal(createdInventory.body.stockStatus, 'in_stock')
  assert.equal(createdInventory.body.part.partNumber, `9912-2RS-${suffix}`)

  const updated = await request(app)
    .patch(`/api/inventory/${createdInventory.body.id}`)
    .send({ quantityAvailable: 1 })
    .expect(200)
  assert.equal(updated.body.stockStatus, 'low_stock')

  const outOfStock = await request(app)
    .patch(`/api/inventory/${createdInventory.body.id}`)
    .send({ quantityAvailable: 0 })
    .expect(200)
  assert.equal(outOfStock.body.stockStatus, 'out_of_stock')

  const filtered = await request(app)
    .get(`/api/inventory?organizationId=${organization.id}&search=${encodeURIComponent('9912')}`)
    .expect(200)
  assert.ok(
    filtered.body.data.some((row: { id: string }) => row.id === createdInventory.body.id),
    'inventory should be searchable by part number',
  )

  const byStatus = await request(app)
    .get('/api/inventory?stockStatus=out_of_stock&pageSize=100')
    .expect(200)
  assert.ok(
    byStatus.body.data.every((row: { stockStatus: string }) => row.stockStatus === 'out_of_stock'),
  )
})

test('inventory creation rejects an unknown part reference', dbOnly, async () => {
  const organization = await createTestOrganization('FK Guard Factory')
  const response = await request(app)
    .post('/api/inventory')
    .send({
      organizationId: organization.id,
      partId: '99999999-9999-4999-8999-999999999999',
      quantityAvailable: 5,
      unitPrice: 100,
    })
    .expect(422)
  assert.equal(response.body.error.code, 'INVALID_REFERENCE')
})

test('emergency request lifecycle and filtering', dbOnly, async () => {
  const organization = await createTestOrganization('Request Factory')

  const response = await request(app)
    .post('/api/requests')
    .send({
      requesterOrganizationId: organization.id,
      requestedCategory: 'bearing',
      requestedPartNumber: '6205-2RS',
      requiredSpecifications: { bore_mm: 25, seal_type: '2RS' },
      quantity: 2,
      urgency: 'critical',
      productionLossPerHour: 120000,
      deliveryAddress: 'Test gate',
    })
    .expect(201)
  created.requestIds.push(response.body.id)
  assert.equal(response.body.status, 'open')
  assert.equal(response.body.requesterName, organization.name)

  const invalidTransition = await request(app)
    .patch(`/api/requests/${response.body.id}`)
    .send({ status: 'fulfilled' })
    .expect(409)
  assert.equal(invalidTransition.body.error.code, 'TRANSITION_NOT_ALLOWED')

  await request(app).patch(`/api/requests/${response.body.id}`).send({ status: 'matched' }).expect(200)

  const byStatus = await request(app)
    .get('/api/requests?requesterOrganizationId=' + organization.id + '&status=matched')
    .expect(200)
  assert.ok(
    byStatus.body.data.some((row: { id: string }) => row.id === response.body.id),
  )

  const bySearch = await request(app)
    .get(`/api/requests?search=${encodeURIComponent('6205-2RS')}`)
    .expect(200)
  assert.ok(bySearch.body.data.length >= 1)
})

test('request cancellation works from any live state', dbOnly, async () => {
  const organization = await createTestOrganization('Cancel Factory')
  const response = await request(app)
    .post('/api/requests')
    .send({
      requesterOrganizationId: organization.id,
      requestedPartNumber: 'B-52',
      quantity: 1,
      urgency: 'normal',
    })
    .expect(201)
  created.requestIds.push(response.body.id)

  const cancelled = await request(app)
    .post(`/api/requests/${response.body.id}/cancel`)
    .expect(200)
  assert.equal(cancelled.body.status, 'cancelled')

  const second = await request(app).post(`/api/requests/${response.body.id}/cancel`).expect(200)
  assert.equal(second.body.status, 'cancelled', 'cancelling twice is idempotent')
})

test('dashboard summary reflects real rows', dbOnly, async () => {
  const organization = await createTestOrganization('Summary Factory')
  const part = await createTestPart('9913-2RS')

  const inventory = await request(app)
    .post('/api/inventory')
    .send({
      organizationId: organization.id,
      partId: part.id,
      quantityAvailable: 7,
      unitPrice: 900,
    })
    .expect(201)
  created.inventoryIds.push(inventory.body.id)

  await request(app)
    .post('/api/requests')
    .send({
      requesterOrganizationId: organization.id,
      requestedPartNumber: '9913-2RS',
      quantity: 1,
      urgency: 'critical',
    })
    .expect(201)
    .then((response) => created.requestIds.push(response.body.id))

  const summary = await request(app)
    .get(`/api/dashboard/summary?organizationId=${organization.id}`)
    .expect(200)
  assert.equal(summary.body.openRequests, 1)
  assert.equal(summary.body.criticalOpenRequests, 1)
  assert.equal(summary.body.inventoryRecords, 1)
  assert.equal(summary.body.unitsAvailable, 7)
  assert.ok(Array.isArray(summary.body.requestsPerDay))

  const activity = await request(app)
    .get(`/api/activity?organizationId=${organization.id}`)
    .expect(200)
  assert.ok(
    activity.body.data.some((row: { action: string }) => row.action === 'request.created'),
  )
})

test('stock reservation is transactional and consistent', dbOnly, async () => {
  const factory = await createTestOrganization('Reservation Factory')
  const dealer = await createTestOrganization('Reservation Dealer', 'dealer')
  const part = await createTestPart('9914-2RS')

  const inventory = await request(app)
    .post('/api/inventory')
    .send({ organizationId: dealer.id, partId: part.id, quantityAvailable: 6, unitPrice: 1200 })
    .expect(201)
  created.inventoryIds.push(inventory.body.id)

  const emergency = await request(app)
    .post('/api/requests')
    .send({ requesterOrganizationId: factory.id, requestedPartNumber: '9914-2RS', quantity: 2 })
    .expect(201)
  created.requestIds.push(emergency.body.id)

  const { createReservation, cancelReservation } = await import(
    '../src/services/reservations.service.js'
  )
  const { listReservations } = await import('../src/services/reservations.service.js')

  const reservationId = await createReservation({
    requestId: emergency.body.id,
    inventoryId: inventory.body.id,
    requesterOrganizationId: factory.id,
    supplierOrganizationId: dealer.id,
    quantity: 2,
    unitPrice: 1200,
  })
  created.reservationIds.push(reservationId)

  const afterReserve = await request(app)
    .get(`/api/inventory/${inventory.body.id}`)
    .expect(200)
  assert.equal(afterReserve.body.quantityReserved, 2)
  assert.equal(afterReserve.body.quantityFree, 4)

  const active = await listReservations({ page: 1, pageSize: 10, requesterOrganizationId: factory.id })
  assert.ok(active.data.some((row) => row.id === reservationId))

  await cancelReservation(reservationId)
  const afterCancel = await request(app)
    .get(`/api/inventory/${inventory.body.id}`)
    .expect(200)
  assert.equal(afterCancel.body.quantityReserved, 0, 'stock must be released on cancellation')
})

test('concurrent reservations cannot over-allocate stock', dbOnly, async () => {
  const factory = await createTestOrganization('Concurrency Factory')
  const dealer = await createTestOrganization('Concurrency Dealer', 'dealer')
  const part = await createTestPart('9915-2RS')

  const inventory = await request(app)
    .post('/api/inventory')
    .send({ organizationId: dealer.id, partId: part.id, quantityAvailable: 5, unitPrice: 700 })
    .expect(201)
  created.inventoryIds.push(inventory.body.id)

  const emergency = await request(app)
    .post('/api/requests')
    .send({ requesterOrganizationId: factory.id, requestedPartNumber: '9915-2RS', quantity: 4 })
    .expect(201)
  created.requestIds.push(emergency.body.id)

  const { createReservation } = await import('../src/services/reservations.service.js')
  const results = await Promise.allSettled([
    createReservation({
      requestId: emergency.body.id,
      inventoryId: inventory.body.id,
      requesterOrganizationId: factory.id,
      supplierOrganizationId: dealer.id,
      quantity: 4,
      unitPrice: 700,
    }),
    createReservation({
      requestId: emergency.body.id,
      inventoryId: inventory.body.id,
      requesterOrganizationId: factory.id,
      supplierOrganizationId: dealer.id,
      quantity: 4,
      unitPrice: 700,
    }),
  ])

  const succeeded = results.filter((result) => result.status === 'fulfilled')
  const rejected = results.filter((result) => result.status === 'rejected')
  assert.equal(succeeded.length, 1, 'exactly one reservation must win')
  assert.equal(rejected.length, 1)
  for (const result of succeeded) {
    created.reservationIds.push((result as PromiseFulfilledResult<string>).value)
  }
  const failure = rejected[0] as PromiseRejectedResult
  assert.match(String(failure.reason?.message ?? ''), /INSUFFICIENT_STOCK/i)

  const after = await request(app).get(`/api/inventory/${inventory.body.id}`).expect(200)
  assert.equal(after.body.quantityReserved, 4, 'reserved quantity must match the single winner')
})

test('reservation expiry releases stock', dbOnly, async () => {
  const factory = await createTestOrganization('Expiry Factory')
  const dealer = await createTestOrganization('Expiry Dealer', 'dealer')
  const part = await createTestPart('9916-2RS')

  const inventory = await request(app)
    .post('/api/inventory')
    .send({ organizationId: dealer.id, partId: part.id, quantityAvailable: 3, unitPrice: 800 })
    .expect(201)
  created.inventoryIds.push(inventory.body.id)

  const emergency = await request(app)
    .post('/api/requests')
    .send({ requesterOrganizationId: factory.id, requestedPartNumber: '9916-2RS', quantity: 2 })
    .expect(201)
  created.requestIds.push(emergency.body.id)

  const { createReservation, expireReservations } = await import(
    '../src/services/reservations.service.js'
  )
  const reservationId = await createReservation({
    requestId: emergency.body.id,
    inventoryId: inventory.body.id,
    requesterOrganizationId: factory.id,
    supplierOrganizationId: dealer.id,
    quantity: 2,
    unitPrice: 800,
    expiresAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
  })
  created.reservationIds.push(reservationId)

  const expiredCount = await expireReservations()
  assert.ok(expiredCount >= 1, 'at least the test reservation should expire')

  const after = await request(app).get(`/api/inventory/${inventory.body.id}`).expect(200)
  assert.equal(after.body.quantityReserved, 0, 'expired holds must release stock')

  const reservations = await request(app)
    .get(`/api/reservations?status=expired&requesterOrganizationId=${factory.id}`)
    .expect(200)
  assert.ok(reservations.body.data.some((row: { id: string }) => row.id === reservationId))
})

test('a supplier offer cannot be allocated twice', dbOnly, async () => {
  const factory = await createTestOrganization('Duplicate Factory')
  const dealer = await createTestOrganization('Duplicate Dealer', 'dealer')
  const part = await createTestPart('9917-2RS')

  const inventory = await request(app)
    .post('/api/inventory')
    .send({ organizationId: dealer.id, partId: part.id, quantityAvailable: 8, unitPrice: 950 })
    .expect(201)
  created.inventoryIds.push(inventory.body.id)

  const emergency = await request(app)
    .post('/api/requests')
    .send({ requesterOrganizationId: factory.id, requestedPartNumber: '9917-2RS', quantity: 2 })
    .expect(201)
  created.requestIds.push(emergency.body.id)

  const db = getSupabase()
  const { data: offer, error: offerError } = await db
    .from('supplier_offers')
    .insert({
      request_id: emergency.body.id,
      inventory_id: inventory.body.id,
      supplier_organization_id: dealer.id,
      offered_quantity: 2,
      unit_price: 950,
      estimated_delivery_minutes: 120,
      delivery_cost: 400,
      compatibility_status: 'exact',
    })
    .select('id')
    .single()
  assert.equal(offerError, null)
  created.offerIds.push(offer.id)

  const { createReservation } = await import('../src/services/reservations.service.js')
  const first = await createReservation({
    requestId: emergency.body.id,
    inventoryId: inventory.body.id,
    requesterOrganizationId: factory.id,
    supplierOrganizationId: dealer.id,
    quantity: 2,
    unitPrice: 950,
    supplierOfferId: offer.id,
  })
  created.reservationIds.push(first)

  await assert.rejects(
    () =>
      createReservation({
        requestId: emergency.body.id,
        inventoryId: inventory.body.id,
        requesterOrganizationId: factory.id,
        supplierOrganizationId: dealer.id,
        quantity: 2,
        unitPrice: 950,
        supplierOfferId: offer.id,
      }),
    (error: { message?: string }) => String(error?.message ?? '').length > 0,
    'allocating the same offer twice must fail',
  )
})
