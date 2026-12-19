import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.LOG_LEVEL = 'silent'

const liveConfigured = Boolean(process.env.GEMINI_API_KEY)

/**
 * LIVE Gemini integration test. Executes only when a real GEMINI_API_KEY is
 * present in the environment. A successful run of the mocked suite above
 * says nothing about live connectivity — this file is the only place a live
 * result can come from.
 */
const live = {
  skip: liveConfigured ? false : 'GEMINI_API_KEY is not configured in this environment',
}

test('live Gemini extraction of the reference scenario', { ...live, timeout: 60_000 }, async () => {
  const { extractRequest } = await import('../src/services/ai/extraction.js')
  const payload = await extractRequest({
    description:
      'Urgently need 2 SKF 6205-2RS bearings with 25 mm bore for a stopped conveyor. Factory is in Hingna MIDC. Production loss is approximately Rs. 30,000 per hour. Required within 2 hours.',
  })

  assert.equal(payload.source, 'gemini')
  assert.equal(payload.extraction.partNumber, '6205-2RS')
  assert.equal(payload.extraction.manufacturer, 'SKF')
  assert.equal(payload.extraction.quantity, 2)
  assert.equal(payload.extraction.productionLossPerHour, 30_000)
  assert.ok(payload.extraction.evidence.length > 0)
})
