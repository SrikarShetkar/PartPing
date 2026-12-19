import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.LOG_LEVEL = 'silent'

const dbConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
const unconfiguredOnly = { skip: dbConfigured ? 'Database is configured in this environment' : false }

const { createApp } = await import('../src/app.js')
const { default: request } = await import('supertest')

test('health reports the database as not configured without credentials', unconfiguredOnly, async () => {
  const response = await request(createApp()).get('/health').expect(200)
  assert.equal(response.body.checks.database.status, 'not_configured')
  const expectedAi = process.env.GEMINI_API_KEY ? 'configured' : 'not_configured'
  assert.equal(response.body.checks.aiExtraction.status, expectedAi)
})

test('database endpoints return a structured 503 when the database is unavailable', unconfiguredOnly, async () => {
  const response = await request(createApp()).get('/api/organizations').expect(503)
  assert.equal(response.body.error.code, 'DATABASE_UNAVAILABLE')
  assert.match(response.body.error.message, /SUPABASE_URL/)
})

test('organization creation rejects an invalid body', async () => {
  const response = await request(createApp())
    .post('/api/organizations')
    .send({ name: 'X', organizationType: 'factory', industrialArea: 'Hingna MIDC', address: 'A' })
    .expect(422)
  assert.equal(response.body.error.code, 'VALIDATION_ERROR')
  const fields = response.body.error.details.map((detail: { path: string }) => detail.path)
  assert.ok(fields.includes('name'))
  assert.ok(fields.includes('address'))
})

test('organization creation rejects an invalid contact email', async () => {
  const response = await request(createApp())
    .post('/api/organizations')
    .send({
      name: 'Test Organization',
      organizationType: 'dealer',
      industrialArea: 'Hingna MIDC',
      address: 'Plot 9, Hingna MIDC, Nagpur',
      contactEmail: 'not-an-email',
    })
    .expect(422)
  assert.equal(response.body.error.code, 'VALIDATION_ERROR')
})

test('organization creation rejects an out-of-range latitude', async () => {
  await request(createApp())
    .post('/api/organizations')
    .send({
      name: 'Test Organization',
      organizationType: 'dealer',
      industrialArea: 'Hingna MIDC',
      address: 'Plot 9, Hingna MIDC, Nagpur',
      latitude: 123,
    })
    .expect(422)
})

test('invalid organization id in the path is rejected', async () => {
  await request(createApp()).get('/api/organizations/not-a-uuid').expect(422)
})

test('inventory creation rejects a negative quantity', async () => {
  const response = await request(createApp())
    .post('/api/inventory')
    .send({
      organizationId: '11111111-1111-4111-8111-111111111111',
      partId: '22222222-2222-4222-8222-222222222222',
      quantityAvailable: -5,
      unitPrice: 100,
    })
    .expect(422)
  assert.equal(response.body.error.code, 'VALIDATION_ERROR')
  const detail = response.body.error.details.find(
    (issue: { path: string }) => issue.path === 'quantityAvailable',
  )
  assert.match(detail.message, /negative/i)
})

test('inventory creation rejects a negative unit price', async () => {
  await request(createApp())
    .post('/api/inventory')
    .send({
      organizationId: '11111111-1111-4111-8111-111111111111',
      partId: '22222222-2222-4222-8222-222222222222',
      quantityAvailable: 5,
      unitPrice: -1,
    })
    .expect(422)
})

test('inventory update rejects an empty patch', async () => {
  await request(createApp())
    .patch('/api/inventory/11111111-1111-4111-8111-111111111111')
    .send({})
    .expect(422)
})

test('emergency request creation rejects a zero quantity', async () => {
  const response = await request(createApp())
    .post('/api/requests')
    .send({
      requesterOrganizationId: '11111111-1111-4111-8111-111111111111',
      requestedPartNumber: '6205-2RS',
      quantity: 0,
    })
    .expect(422)
  const detail = response.body.error.details.find(
    (issue: { path: string }) => issue.path === 'quantity',
  )
  assert.ok(detail, 'quantity error expected')
})

test('emergency request creation rejects a negative production loss', async () => {
  await request(createApp())
    .post('/api/requests')
    .send({
      requesterOrganizationId: '11111111-1111-4111-8111-111111111111',
      requestedPartNumber: '6205-2RS',
      quantity: 2,
      productionLossPerHour: -100,
    })
    .expect(422)
})

test('emergency request creation rejects an invalid urgency', async () => {
  await request(createApp())
    .post('/api/requests')
    .send({
      requesterOrganizationId: '11111111-1111-4111-8111-111111111111',
      requestedPartNumber: '6205-2RS',
      quantity: 2,
      urgency: 'tomorrow',
    })
    .expect(422)
})

test('emergency request creation requires a part number', async () => {
  await request(createApp())
    .post('/api/requests')
    .send({
      requesterOrganizationId: '11111111-1111-4111-8111-111111111111',
      quantity: 2,
    })
    .expect(422)
})

test('pagination parameters are bounded', async () => {
  await request(createApp()).get('/api/requests?page=0').expect(422)
  await request(createApp()).get('/api/requests?pageSize=1000').expect(422)
  await request(createApp()).get('/api/inventory?page=abc').expect(422)
})

test('list filters are validated against enums', async () => {
  await request(createApp()).get('/api/requests?status=sleeping').expect(422)
  await request(createApp()).get('/api/inventory?stockStatus=plenty').expect(422)
  await request(createApp()).get('/api/offers?compatibilityStatus=maybe').expect(422)
})

test('unknown api routes still return a structured 404', async () => {
  const response = await request(createApp()).get('/api/does-not-exist').expect(404)
  assert.equal(response.body.error.code, 'NOT_FOUND')
})

// ---------------------------------------------------------------------------
// Phase 3 endpoints: AI extraction, matching, imports
// ---------------------------------------------------------------------------

const aiNotConfigured = {
  skip: process.env.GEMINI_API_KEY ? 'GEMINI_API_KEY is configured — live provider takes over' : false,
}

test('AI extraction is honestly unavailable without credentials', aiNotConfigured, async () => {
  const response = await request(createApp())
    .post('/api/ai/extract-request')
    .field(
      'description',
      'Urgently need 2 SKF 6205-2RS bearings with 25 mm bore for a stopped conveyor in Hingna MIDC.',
    )
    .expect(503)
  assert.equal(response.body.error.code, 'AI_NOT_CONFIGURED')
})

test('AI extraction rejects a too-short description', async () => {
  await request(createApp()).post('/api/ai/extract-request').field('description', 'short').expect(422)
})

test('AI extraction requires a description', async () => {
  const response = await request(createApp())
    .post('/api/ai/extract-request')
    .field('someOtherField', 'value')
    .expect(422)
  assert.equal(response.body.error.code, 'VALIDATION_ERROR')
})

test('matches endpoint validates the request id and query', async () => {
  await request(createApp()).get('/api/requests/not-a-uuid/matches').expect(422)
  await request(createApp())
    .get('/api/requests/11111111-1111-4111-8111-111111111111/matches?lossPerHour=-5')
    .expect(422)
})

test('matches endpoint returns a structured 503 without database credentials', unconfiguredOnly, async () => {
  const response = await request(createApp())
    .get('/api/requests/11111111-1111-4111-8111-111111111111/matches')
    .expect(503)
  assert.equal(response.body.error.code, 'DATABASE_UNAVAILABLE')
})

test('import confirm validates the reviewed row payload', async () => {
  const response = await request(createApp())
    .post('/api/inventory/import/confirm')
    .send({ importId: 'not-a-uuid', rows: [] })
    .expect(422)
  assert.equal(response.body.error.code, 'VALIDATION_ERROR')

  await request(createApp())
    .post('/api/inventory/import/confirm')
    .send({
      importId: '11111111-1111-4111-8111-111111111111',
      rows: [{ rowNumber: 1, action: 'import', category: 'flux-capacitor' }],
    })
    .expect(422)
})

test('import preview requires a file and a valid organization', async () => {
  const response = await request(createApp())
    .post('/api/inventory/import/preview')
    .field('organizationId', 'not-a-uuid')
    .expect(422)
  assert.equal(response.body.error.code, 'VALIDATION_ERROR')

  const noFile = await request(createApp())
    .post('/api/inventory/import/preview')
    .field('organizationId', '11111111-1111-4111-8111-111111111111')
    .expect(422)
  assert.equal(noFile.body.error.code, 'VALIDATION_ERROR')
})

test('import preview rejects unsupported file types before parsing', async () => {
  const response = await request(createApp())
    .post('/api/inventory/import/preview')
    .field('organizationId', '11111111-1111-4111-8111-111111111111')
    .attach('file', Buffer.from('binary junk'), { filename: 'report.pdf', contentType: 'application/pdf' })
    .expect(422)
  assert.equal(response.body.error.code, 'INVALID_FILE')
})

test('import preview requires the database (no silent fallback)', unconfiguredOnly, async () => {
  const response = await request(createApp())
    .post('/api/inventory/import/preview')
    .field('organizationId', '11111111-1111-4111-8111-111111111111')
    .attach(
      'file',
      Buffer.from('Item Description,Qty,Rate\nSKF brg 6205 2RS,12,450\n'),
      { filename: 'stock.csv', contentType: 'text/csv' },
    )
    .expect(503)
  assert.equal(response.body.error.code, 'DATABASE_UNAVAILABLE')
})

test('import history is database-backed', unconfiguredOnly, async () => {
  await request(createApp()).get('/api/inventory/import/history').expect(503)
})
