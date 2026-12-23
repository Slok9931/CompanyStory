import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chartDescription, chartScale } from '../src/lib/chart.ts'

test('each chart takes its unit from its own values', () => {
  assert.deepEqual(chartScale([18_40_000, null, 11_24_60_000]), { unit: 'crore', size: 1e7, flat: false })
  assert.deepEqual(chartScale([-3_00_000]), { unit: 'lakh', size: 1e5, flat: false })
  assert.deepEqual(chartScale([900, 1200]), { unit: '', size: 1, flat: false })
})

test('zero revenue is flat, not a scale of zeros', () => {
  assert.deepEqual(chartScale([0]), { unit: '', size: 1, flat: true })
  assert.deepEqual(chartScale([0, null, 0]), { unit: '', size: 1, flat: true })
})

test('the description names one year once', () => {
  assert.match(chartDescription([{ financialYear: '2023-24' }]), /profit for 2023-24\./)
  assert.match(chartDescription([{ financialYear: '2016-17' }, { financialYear: '2017-18' }]), /from 2016-17 to 2017-18\./)
})
