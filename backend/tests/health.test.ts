import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.LOG_LEVEL = 'silent'

const { createApp } = await import('../src/app.js')
const { default: request } = await import('supertest')

test('GET /health returns a 200 status payload', async () => {
  const response = await request(createApp()).get('/health').expect(200)

  assert.equal(response.body.status, 'ok')
  assert.equal(response.body.service, 'partping-api')
  assert.equal(response.body.environment, 'test')
  assert.ok(typeof response.body.uptimeSeconds === 'number')
  assert.ok(!Number.isNaN(Date.parse(response.body.timestamp)))
  assert.equal(response.body.checks.api.status, 'ok')
  assert.equal(response.body.checks.database.status, 'not_configured')
})

test('GET /api/health aliases the same status payload', async () => {
  const response = await request(createApp()).get('/api/health').expect(200)

  assert.equal(response.body.status, 'ok')
  assert.match(String(response.headers['content-type']), /application\/json/)
})

test('health responses carry a request id header', async () => {
  const response = await request(createApp()).get('/health').expect(200)

  assert.ok(response.headers['x-request-id'])
})

test('unknown routes return a structured 404', async () => {
  const response = await request(createApp()).get('/api/does-not-exist').expect(404)

  assert.equal(response.body.error.code, 'NOT_FOUND')
  assert.match(response.body.error.message, /not found/i)
  assert.ok(response.body.error.requestId)
})
