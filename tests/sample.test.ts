import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyse, parseFilings } from '../src/lib/filings/index.ts'
import { issue, kinds, sampleText } from './helpers.ts'

const parsed = parseFilings(sampleText)
assert.ok(parsed.ok)
const record = analyse(parsed.file)

test('yearly figures match the plan, in rupees', () => {
  assert.deepEqual(
    record.years.map((y) => [y.financialYear, y.revenue, y.profit, y.status]),
    [
      ['2016-17', 18_40_000, -3_10_000, 'filed'],
      ['2017-18', 96_40_000, 4_10_000, 'filed'],
      ['2018-19', 2_14_70_000, 18_20_000, 'filed'],
      ['2019-20', 1_98_30_000, -22_60_000, 'filed'],
      ['2020-21', null, null, 'missing'],
      ['2021-22', 4_12_90_000, 29_80_000, 'filed'],
      ['2022-23', 6_38_00_000, 54_00_000, 'filed'],
      ['2023-24', 8_91_00_000, 77_00_000, 'corrected'],
      ['2024-25', 11_24_60_000, 1_02_30_000, 'filed'],
    ],
  )
})

test('finds exactly the eight known problems, most serious first', () => {
  assert.deepEqual(kinds(record), [
    'unit-corrected', 'missing-accounts', 'loan-order',
    'revised-accounts',
    'duplicate', 'mixed-units', 'missing-returns', 'late-accounts',
  ])
})

test('every problem has a summary short enough for one line on a phone', () => {
  for (const { kind, summary } of record.issues) assert.ok(summary.length > 0 && summary.length <= 42, `${kind}: ${summary}`)
  assert.equal(issue(record, 'unit-corrected').summary, 'Filed as ₹8.91 lakh, read as ₹8.91 crore.')
})

test('the wrong unit is corrected and the filed value is kept', () => {
  const year = record.years.find((y) => y.financialYear === '2023-24')!
  assert.deepEqual(year.asFiled, { revenue: 8_91_000, profit: 77_000, unit: 'lakhs' })
  const found = issue(record, 'unit-corrected')
  assert.deepEqual(found.filings, ['S1239'])
  assert.equal(found.confidence, 'likely')
  assert.match(found.action, /₹8\.91 crore/)
  assert.match(found.action, /our correction/)
})

test('the missing year is reported', () => {
  assert.deepEqual(issue(record, 'missing-accounts').financialYears, ['2020-21'])
})

test('the loan is repaid with an uncertain date', () => {
  assert.equal(record.loans.length, 1)
  assert.equal(record.loans[0].status, 'repaid-date-uncertain')
  const found = issue(record, 'loan-order')
  assert.deepEqual(found.filings, ['S1102', 'S1190'])
  assert.match(found.found, /probably a typing mistake/)
  assert.match(found.found, /only a clue, .*S1129 is dated 12 January 2021, but S1130 is dated earlier, 2 December 2020/)
  assert.match(found.found, /between S1171 \(15 December 2022\) and S1204 \(29 October 2023\)/)
})

test('the revised 2021-22 accounts replace the first version', () => {
  const year = record.years.find((y) => y.financialYear === '2021-22')!
  assert.equal(year.source, 'S1171')
  assert.deepEqual(year.replaces, ['S1166'])
})

test('S1081 is counted once, keeping the standard date', () => {
  assert.deepEqual(record.duplicates.map((f) => f.filedRaw), ['29/10/2019'])
  assert.equal(record.filings.filter((f) => f.id === 'S1081').length, 1)
  assert.equal(record.filings.length, 18)
})

test('all three units are reported', () => {
  assert.match(issue(record, 'mixed-units').found, /rupees, lakhs and crores/)
})

test('missing annual returns are reported without blame', () => {
  const found = issue(record, 'missing-returns')
  assert.deepEqual(found.financialYears, ['2018-19', '2019-20', '2020-21', '2021-22', '2023-24', '2024-25'])
  assert.match(found.action, /may have been filed/)
})

test('the late 2019-20 accounts mention Covid', () => {
  const found = issue(record, 'late-accounts')
  assert.deepEqual(found.filings, ['S1129'])
  assert.match(found.action, /Covid/)
})

test('directors, shareholders and incorporation', () => {
  assert.deepEqual(record.currentDirectors, ['Meera Joshi', 'Farah Khan'])
  assert.deepEqual(record.years.map((y) => y.shareholders), [2, 2, null, null, null, null, 5, null, null])
  assert.equal(record.incorporated?.filed, '2016-07-11')
  assert.equal(record.incorporated?.capital, 1_00_000)
})

test('the original filings are not modified', () => {
  const original = JSON.parse(sampleText).filings
  const kept = [...record.filings, ...record.duplicates].sort((a, b) => a.index - b.index)
  assert.deepEqual(kept.map((f) => f.raw), original)
})
