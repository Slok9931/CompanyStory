import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { accounts, change, healthy, issue, kinds, run } from './helpers.ts'

test('a healthy company has no problems', () => {
  assert.deepEqual(kinds(run(healthy(8))), [])
})

describe('wrong units', () => {
  test('fixes a value filed 100 times too large', () => {
    const record = run(change(healthy(6), 'A30', { unit: 'crores' }))
    issue(record, 'unit-corrected')
    assert.equal(record.years[2].revenue, 121e5)
  })

  test('fixes two wrong years around a correct one, and leaves that one alone', () => {
    let filings = healthy(8)
    const inCrores = (id: string) => (filings.find((f) => f.id === id)!.revenue as number) / 100
    filings = change(filings, 'A30', { revenue: inCrores('A30') })
    filings = change(filings, 'A50', { revenue: inCrores('A50') })
    const record = run(filings)
    assert.deepEqual(record.years.map((y) => y.status), ['filed', 'filed', 'corrected', 'filed', 'corrected', 'filed', 'filed', 'filed'])
  })

  test('fixes the wrong years, not the correct one between them that was filed in crores', () => {
    let filings = change(healthy(7), 'A30', { revenue: 1.21 })
    filings = change(filings, 'A50', { revenue: 1.46 })
    filings = change(filings, 'A40', { unit: 'crores', revenue: 1.33 })
    const record = run(filings)
    assert.deepEqual(record.years.map((y) => y.status), ['filed', 'filed', 'corrected', 'filed', 'corrected', 'filed', 'filed'])
    assert.equal(record.years[3].revenue, 133e5)
  })

  test('does not touch a real slump or a zero-revenue year', () => {
    assert.deepEqual(kinds(run(change(healthy(5), 'A30', { revenue: 15 }))), [])
    assert.deepEqual(kinds(run(change(healthy(5), 'A30', { revenue: 0 }))), [])
  })

  test('flags the latest year but never changes it', () => {
    const record = run(change(healthy(5), 'A50', { revenue: 1.46 }))
    assert.equal(issue(record, 'unit-suspect').confidence, 'unsure')
    assert.equal(record.years[4].revenue, 1.46e5)
    assert.equal(record.years[4].status, 'filed')
  })
})

describe('missing years', () => {
  test('several gaps make one issue', () => {
    const record = run(healthy(8).filter((f) => !['A30', 'A40', 'A60'].includes(f.id as string)))
    assert.deepEqual(issue(record, 'missing-accounts').financialYears, ['2012-13', '2013-14', '2015-16'])
  })

  test('counts from incorporation, not from the first accounts', () => {
    const record = run(healthy(4).filter((f) => f.id !== 'A10'))
    assert.deepEqual(issue(record, 'missing-accounts').financialYears, ['2010-11'])
  })

  test('a company formed in February may skip straight to the next year', () => {
    assert.deepEqual(kinds(run(change(healthy(4), 'A1', { filed: '2010-02-10' }))), [])
  })

  test('a mistyped year does not create a century of gaps', () => {
    const record = run([...healthy(4), accounts('A90', 1911, 100, { filed: '2014-12-01' })])
    issue(record, 'impossible-year')
    assert.equal(record.years.length, 4)
  })
})

describe('repeats and versions', () => {
  test('one number on two different filings keeps both', () => {
    const record = run([...healthy(3), { id: 'A31', form: 'Director joined', filed: '2013-11-28', name: 'Ravi' }])
    issue(record, 'conflicting-id')
    assert.equal(record.duplicates.length, 0)
    assert.ok(record.currentDirectors.includes('Ravi'))
  })

  test('a revised version wins even when listed first', () => {
    const revised = accounts('A35', 2012, 130, { filed: '2013-12-20', note: 'Revised' })
    const record = run([revised, ...healthy(3)])
    assert.equal(record.years[2].source, 'A35')
    assert.equal(issue(record, 'revised-accounts').confidence, 'certain')
  })

  test('a revised version beats a later one that is not marked', () => {
    const revised = accounts('A32', 2012, 130, { filed: '2013-11-28', note: 'Revised' })
    const record = run([...healthy(3), revised, accounts('A35', 2012, 140, { filed: '2013-12-20' })])
    assert.equal(record.years[2].source, 'A32')
    assert.deepEqual(record.years[2].replaces, ['A30', 'A35'])
  })

  test('without a revised note, the latest version wins with less certainty', () => {
    const record = run([...healthy(3), accounts('A35', 2012, 130, { filed: '2013-12-20' })])
    assert.equal(record.years[2].source, 'A35')
    assert.equal(issue(record, 'revised-accounts').confidence, 'likely')
  })
})

describe('dates', () => {
  test('day-first dates are read and reported', () => {
    const record = run(change(healthy(3), 'A20', { filed: '28/10/2012' }))
    assert.equal(record.filings.find((f) => f.id === 'A20')?.filed, '2012-10-28')
    issue(record, 'date-format')
  })

  test('impossible dates are not guessed, and the figures survive', () => {
    const record = run(change(healthy(3), 'A20', { filed: '2012-02-31' }))
    issue(record, 'date-unreadable')
    assert.equal(record.filings.find((f) => f.id === 'A20')?.filed, null)
    assert.equal(record.years[1].revenue, 110e5)
  })

  test('late accounts in an ordinary year do not mention Covid', () => {
    const record = run(change(healthy(3), 'A30', { filed: '2013-11-20' }))
    assert.doesNotMatch(issue(record, 'late-accounts').action, /Covid/)
  })

  test('first accounts get the longer first-year deadline', () => {
    const filings = change(change(healthy(2), 'A10', { filed: '2011-12-15' }), 'A11', { filed: '2011-12-20' })
    assert.deepEqual(kinds(run(filings)), [])
  })

  test('accounts dated before the year ended', () => {
    issue(run(change(healthy(3), 'A30', { filed: '2012-12-01' })), 'early-accounts')
  })

  test('filings dated before incorporation', () => {
    issue(run(change(healthy(3), 'A21', { filed: '2009-11-27' })), 'before-incorporation')
  })

  test('a date out of step with its number', () => {
    const found = issue(run(change(healthy(5), 'A31', { filed: '2010-11-27' })), 'date-order')
    assert.deepEqual(found.filings, ['A31'])
    assert.match(found.found, /only a clue, not proof/)
  })
})

describe('loans', () => {
  const loan = (id: string, form: string, filed: string, amount = 500000) => ({ id, form, filed, lender: 'Bank', amount_inr: amount })

  test('a normal loan is open, then repaid', () => {
    const taken = loan('L1', 'Loan registered', '2012-01-01')
    assert.equal(run([taken]).loans[0].status, 'open')
    const record = run([taken, loan('L2', 'Loan repaid', '2013-01-01')])
    assert.equal(record.loans[0].status, 'repaid')
    assert.deepEqual(kinds(record), [])
  })

  test('a bad repayment date does not steal another loan’s repayment', () => {
    const record = run([
      loan('L1', 'Loan registered', '2012-01-01'),
      loan('L2', 'Loan registered', '2014-01-01'),
      loan('L3', 'Loan repaid', '2011-01-01'),
      loan('L4', 'Loan repaid', '2013-01-01'),
    ])
    assert.deepEqual(record.loans.map((l) => l.status), ['repaid', 'repaid-date-uncertain'])
  })

  test('a repayment with no loan', () => {
    issue(run([loan('L1', 'Loan registered', '2012-01-01'), loan('L2', 'Loan repaid', '2013-01-01', 1)]), 'loan-unmatched')
  })
})

test('directors who leave without joining, or join twice', () => {
  const filed = '2010-06-01'
  issue(run([...healthy(1), { id: 'A5', form: 'Director left', filed, name: 'Nobody' }]), 'director-mismatch')
  issue(run([...healthy(1), { id: 'A5', form: 'Director joined', filed, name: 'asha' }]), 'director-mismatch')
})
