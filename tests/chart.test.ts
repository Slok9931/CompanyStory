import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chartDescription, chartScale, yearSummary } from '../src/lib/chart.ts'

test('each chart takes its unit from its own values', () => {
  assert.deepEqual(chartScale([18_40_000, null, 11_24_60_000]), { unit: 'crore', size: 1e7, flat: false })
  assert.deepEqual(chartScale([-3_00_000]), { unit: 'lakh', size: 1e5, flat: false })
  assert.deepEqual(chartScale([900, 1200]), { unit: '', size: 1, flat: false })
})

test('zero revenue is flat, not a scale of zeros', () => {
  assert.deepEqual(chartScale([0]), { unit: '', size: 1, flat: true })
  assert.deepEqual(chartScale([0, null, 0]), { unit: '', size: 1, flat: true })
})

test('one typo does not set the chart scale', () => {
  assert.deepEqual(chartScale([11_24_60_000, 1e18]), { unit: 'crore', size: 1e7, flat: false })
})

test('each year has a label a screen reader can read', () => {
  assert.equal(
    yearSummary({ financialYear: '2024-25', revenue: 112460000, profit: -2260000 }),
    '2024-25: revenue ₹11.25 crore, a loss of ₹22.6 lakh',
  )
  assert.equal(yearSummary({ financialYear: '2023-24', revenue: 89000000, profit: 7700000 }), '2023-24: revenue ₹8.9 crore, a profit of ₹77 lakh')
  assert.equal(yearSummary({ financialYear: '2020-21', revenue: null, profit: null }), '2020-21: no usable accounts')
})

test('the description names one year once', () => {
  assert.match(chartDescription([{ financialYear: '2023-24' }]), /profit for 2023-24\./)
  assert.match(chartDescription([{ financialYear: '2016-17' }, { financialYear: '2017-18' }]), /from 2016-17 to 2017-18\./)
})
