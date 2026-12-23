import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { formatMoney, parseFilings } from '../src/lib/filings/index.ts'
import { parseDate, parseFinancialYear, parseNumber, yearLabel } from '../src/lib/filings/values.ts'
import { accounts, healthy, issue, kinds, run } from './helpers.ts'

describe('files we cannot use', () => {
  const cases: [string, string, string][] = [
    ['empty text', '  \n', 'empty'],
    ['cut-off JSON', '{"company": "A", "filings": [', 'not-json'],
    ['a web page', '<!doctype html>', 'not-json'],
    ['null', 'null', 'wrong-shape'],
    ['a bare list', '[]', 'wrong-shape'],
    ['no filings key', '{"company": "A"}', 'wrong-shape'],
    ['an empty list', '{"company": "A", "filings": []}', 'no-filings'],
    ['only junk filings', '{"filings": [null, 4, "x", {}]}', 'no-usable-filings'],
    ['a huge file', ' '.repeat(2_000_000) + '{}', 'too-large'],
  ]
  for (const [name, text, code] of cases) {
    test(name, () => {
      const result = parseFilings(text)
      assert.ok(!result.ok)
      assert.equal(result.error.code, code)
      assert.ok(result.error.title && result.error.message)
    })
  }
})

test('bad filings are set aside with a reason, and the rest still load', () => {
  const bad = [
    null,
    { id: 'B1' },
    accounts('B2', 2013, 100, { unit: 'dollars' }),
    accounts('B3', 2013, 100, { revenue: 'lots' }),
    accounts('B4', 2013, 100, { financial_year: '2013-19' }),
    accounts('B5', 2013, -5),
    { id: 'B6', form: 'Loan registered', filed: '2012-01-01' },
    { id: 'B7', form: 'Director left', filed: '2012-01-01' },
  ]
  const record = run([...healthy(3), ...bad])
  assert.equal(record.setAside.length, bad.length)
  assert.ok(record.setAside.every((s) => s.reason))
  assert.equal(record.years.length, 3)
  assert.deepEqual(kinds(record), ['set-aside'])
  issue(record, 'set-aside')
})

test('odd but harmless input does not crash', () => {
  const record = run([{ form: 'constructor', filed: 7 }, { form: '__proto__' }, { form: 'New form type', filed: '2020-01-01' }], 42)
  assert.equal(record.company, null)
  assert.deepEqual(record.filings.map((f) => f.form), ['other', 'other', 'other'])
  assert.deepEqual(record.years, [])
})

test('forty years of filings', () => {
  const record = run(healthy(40, 1980))
  assert.equal(record.years.length, 40)
  assert.deepEqual(kinds(record), [])
  assert.equal(record.years[19].financialYear, '1999-00')
})

test('five thousand filings are handled in under two seconds', () => {
  const many = Array.from({ length: 5000 }, (_, i) => ({ id: `E${i + 1}`, form: 'Director joined', filed: '2012-01-01', name: `Person ${i}` }))
  const started = performance.now()
  assert.equal(run([...healthy(3), ...many]).filings.length, 5007)
  assert.ok(performance.now() - started < 2000)
})

test('reads dates, years and numbers', () => {
  assert.equal(parseDate('29/10/2019'), '2019-10-29')
  assert.equal(parseDate('10/29/2019'), null)
  assert.equal(parseDate('2019-02-29'), null)
  assert.equal(parseDate('2020-02-29'), '2020-02-29')
  assert.equal(parseFinancialYear('FY 2016-2017'), '2016-17')
  assert.equal(parseFinancialYear('1999-00'), '1999-00')
  assert.equal(parseFinancialYear('2016'), null)
  assert.equal(yearLabel(2008), '2008-09')
  assert.equal(parseNumber('18,40,000'), 1840000)
  assert.equal(parseNumber(''), null)
})

test('a figure too large to be real is not printed', () => {
  assert.equal(formatMoney(1e18), 'an implausible figure (not shown)')
  assert.equal(formatMoney(-1e18), 'an implausible figure (not shown)')
  assert.equal(formatMoney(Number.POSITIVE_INFINITY), 'an implausible figure (not shown)')
  // A company ten times the size of the largest Indian one still prints.
  assert.equal(formatMoney(1e13), '₹10,00,000 crore')
})

test('formats money the Indian way', () => {
  assert.equal(formatMoney(112460000), '₹11.25 crore')
  assert.equal(formatMoney(-2260000), '−₹22.6 lakh')
  assert.equal(formatMoney(45000), '₹45,000')
  assert.equal(formatMoney(0), '₹0')
})
