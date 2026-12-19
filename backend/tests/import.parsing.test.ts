import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

process.env.NODE_ENV = 'test'
process.env.LOG_LEVEL = 'silent'

const { parseInventoryTable, detectSourceType } = await import('../src/services/import/fileParser.js')
const { mapColumnsDeterministic, normalizeRow, parseQuantity, parsePrice, normalizedPartKey } = await import(
  '../src/services/import/rowNormalizer.js'
)

const CSV = [
  'Item Description,Qty,Rate',
  'SKF brg 6205 2RS,12,450',
  '"Prox M18, PNP NO 24V",8,1200',
  'V Belt A-42,5,Rs 350',
  'Mystery item, ,  ',
].join('\n')

function csvBuffer(text: string): Buffer {
  return Buffer.from(text, 'utf8')
}

test('detects source type from file names', () => {
  assert.equal(detectSourceType('stock.csv'), 'csv')
  assert.equal(detectSourceType('stock.XLSX'), 'excel')
  assert.equal(detectSourceType('photo.jpg'), null)
})

test('parses CSV with quoted descriptions containing commas', async () => {
  const table = await parseInventoryTable(csvBuffer(CSV), 'stock.csv', 'text/csv')
  assert.equal(table.sourceType, 'csv')
  assert.deepEqual(table.headers, ['Item Description', 'Qty', 'Rate'])
  assert.equal(table.rows.length, 4)
  assert.equal(table.rows[1]?.['Item Description'], 'Prox M18, PNP NO 24V')
})

test('parses a real XLSX workbook', async () => {
  const buffer = readFileSync(new URL('./fixtures/sample.xlsx', import.meta.url))
  const table = await parseInventoryTable(buffer, 'stock.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  assert.equal(table.sourceType, 'excel')
  assert.deepEqual(table.headers, ['Item Description', 'Qty', 'Rate'])
  assert.equal(table.rows.length, 3)
  assert.equal(table.rows[0]?.['Item Description'], 'SKF brg 6205 2RS')
  assert.equal(table.rows[0]?.Qty, '12')
})

test('rejects a malformed XLSX file with a structured error', async () => {
  await assert.rejects(
    parseInventoryTable(Buffer.from('not a zip file at all'), 'bad.xlsx', 'application/vnd.ms-excel'),
    (error: { code?: string; status?: number }) => error.code === 'INVALID_FILE' && error.status === 422,
  )
})

test('rejects unsupported file types', async () => {
  await assert.rejects(
    parseInventoryTable(Buffer.from('hello'), 'photo.jpg', 'image/jpeg'),
    (error: { code?: string }) => error.code === 'INVALID_FILE',
  )
})

test('enforces the row-count limit', async () => {
  const rows = ['Item Description,Qty,Rate']
  for (let i = 0; i < 600; i += 1) rows.push(`Part ${i},1,10`)
  await assert.rejects(
    parseInventoryTable(csvBuffer(rows.join('\n')), 'huge.csv', 'text/csv'),
    (error: { code?: string }) => error.code === 'FILE_TOO_LARGE',
  )
})

test('maps inconsistent column names to canonical roles', () => {
  const { mapping, ambiguous } = mapColumnsDeterministic([
    'Item Description (English)',
    'Closing Stock',
    'Unit Price (INR)',
    'Part No.',
    'Make',
  ])
  assert.equal(mapping.description, 'Item Description (English)')
  assert.equal(mapping.quantity, 'Closing Stock')
  assert.equal(mapping.rate, 'Unit Price (INR)')
  assert.equal(mapping.partNumber, 'Part No.')
  assert.equal(mapping.manufacturer, 'Make')
  assert.equal(ambiguous.length, 0)
})

test('flags ambiguous duplicate description columns', () => {
  const { mapping, ambiguous } = mapColumnsDeterministic(['Description', 'Item Description', 'Qty'])
  assert.equal(mapping.quantity, 'Qty')
  const ambiguity = ambiguous.find((entry) => entry.role === 'description')
  assert.ok(ambiguity)
  assert.equal(ambiguity?.candidates.length, 2)
})

test('normalizes a bearing row and keeps the meaningful variant suffix', () => {
  const row = normalizeRow(1, { 'Item Description': 'SKF brg 6205 2RS', Qty: '12', Rate: '450' }, {
    description: 'Item Description',
    quantity: 'Qty',
    rate: 'Rate',
    partNumber: null,
    manufacturer: null,
    category: null,
  })
  assert.equal(row.status, 'ok')
  assert.equal(row.normalized?.category, 'bearing')
  assert.equal(row.normalized?.manufacturer, 'SKF')
  assert.equal(row.normalized?.partNumber, '6205-2RS')
  assert.equal(row.normalized?.quantity, 12)
  assert.equal(row.normalized?.unitPrice, 450)
  assert.equal(row.normalized?.specifications.seal_type, '2RS')
})

test('normalizes a sensor row and flags the missing part number for review', () => {
  const row = normalizeRow(2, { 'Item Description': 'Prox M18 PNP NO 24V', Qty: '8', Rate: '1200' }, {
    description: 'Item Description',
    quantity: 'Qty',
    rate: 'Rate',
    partNumber: null,
    manufacturer: null,
    category: null,
  })
  assert.equal(row.status, 'needs_review')
  assert.equal(row.normalized?.category, 'sensor')
  assert.equal(row.normalized?.partNumber, null)
  assert.equal(row.normalized?.specifications.thread, 'M18')
  assert.equal(row.normalized?.specifications.output_type, 'PNP')
  assert.equal(row.normalized?.specifications.no_nc, 'NO')
  assert.ok(row.issues.some((issue) => issue.reasonCode === 'MISSING_PART_NUMBER'))
})

test('normalizes a V-belt row into section and length', () => {
  const row = normalizeRow(3, { 'Item Description': 'V Belt A-42', Qty: '5', Rate: 'Rs 350' }, {
    description: 'Item Description',
    quantity: 'Qty',
    rate: 'Rate',
    partNumber: null,
    manufacturer: null,
    category: null,
  })
  assert.equal(row.status, 'ok')
  assert.equal(row.normalized?.partNumber, 'A-42')
  assert.equal(row.normalized?.specifications.belt_section, 'A')
  assert.equal(row.normalized?.specifications.length_inches, 42)
  assert.equal(row.normalized?.unitPrice, 350)
})

test('rows without any identifying information are rejected', () => {
  const row = normalizeRow(4, { 'Item Description': '', Qty: '', Rate: '' }, {
    description: 'Item Description',
    quantity: 'Qty',
    rate: 'Rate',
    partNumber: null,
    manufacturer: null,
    category: null,
  })
  assert.equal(row.status, 'rejected')
  assert.equal(row.normalized, null)
  assert.ok(row.issues.some((issue) => issue.reasonCode === 'NO_IDENTIFYING_INFORMATION'))
})

test('negative and non-numeric quantities are refused, never invented', () => {
  assert.equal(parseQuantity('-5').value, null)
  assert.ok(parseQuantity('-5').issue)
  assert.equal(parseQuantity('abc').value, null)
  assert.ok(parseQuantity('abc').issue)
  assert.equal(parseQuantity('12 pcs').value, 12)
  assert.equal(parseQuantity('').value, null)
})

test('prices accept Rs / commas, refuse negatives', () => {
  assert.equal(parsePrice('Rs 1,200').value, 1200)
  assert.equal(parsePrice('450/-').value, 450)
  assert.equal(parsePrice('-100').value, null)
  assert.ok(parsePrice('-100').issue)
  assert.equal(parsePrice('n/a').value, null)
})

test('duplicate part numbers within a file share a normalized key', () => {
  const first = normalizedPartKey('SKF', '6205 2RS')
  const second = normalizedPartKey('skf', '6205-2RS')
  assert.equal(first, second)
  assert.notEqual(first, normalizedPartKey('NSK', '6205-2RS'))
})

test('explicitly mapped part numbers take precedence over description parsing', () => {
  const row = normalizeRow(1, { Item: 'spare bearing', 'Part No.': '22220-E1', Qty: '2', Rate: '100' }, {
    description: 'Item',
    quantity: 'Qty',
    rate: 'Rate',
    partNumber: 'Part No.',
    manufacturer: null,
    category: null,
  })
  assert.equal(row.normalized?.partNumber, '22220-E1')
})
