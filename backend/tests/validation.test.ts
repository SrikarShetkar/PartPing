import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.LOG_LEVEL = 'silent'

const express = (await import('express')).default
const { z } = await import('zod')
const { validateBody, validateQuery } = await import('../src/middleware/validate.js')
const { errorHandler } = await import('../src/middleware/errorHandler.js')
const { default: request } = await import('supertest')

const itemSchema = z.object({
  name: z.string().trim().min(2),
  quantity: z.coerce.number().int().positive(),
})

function buildApp() {
  const app = express()
  app.use(express.json())
  app.post('/items', validateBody(itemSchema), (req, res) => {
    res.status(201).json(req.body)
  })
  app.get('/search', validateQuery(z.object({ query: z.string().min(1) })), (req, res) => {
    res.status(200).json(req.query)
  })
  app.use(errorHandler)
  return app
}

test('valid request bodies are parsed and forwarded', async () => {
  const response = await request(buildApp())
    .post('/items')
    .send({ name: '  Bearing  ', quantity: '2' })
    .expect(201)

  assert.deepEqual(response.body, { name: 'Bearing', quantity: 2 })
})

test('invalid request bodies return 422 with field details', async () => {
  const response = await request(buildApp())
    .post('/items')
    .send({ name: 'x', quantity: 0 })
    .expect(422)

  assert.equal(response.body.error.code, 'VALIDATION_ERROR')
  assert.equal(response.body.error.details.length, 2)
  assert.deepEqual(
    response.body.error.details.map((detail: { path: string }) => detail.path).sort(),
    ['name', 'quantity'],
  )
})

test('query validation rejects missing parameters', async () => {
  const response = await request(buildApp()).get('/search').expect(422)

  assert.equal(response.body.error.code, 'VALIDATION_ERROR')
})

test('malformed JSON returns a 400 instead of a 500', async () => {
  const response = await request(buildApp())
    .post('/items')
    .set('Content-Type', 'application/json')
    .send('{ "name": ')
    .expect(400)

  assert.equal(response.body.error.code, 'BAD_REQUEST')
  assert.match(response.body.error.message, /malformed json/i)
})
