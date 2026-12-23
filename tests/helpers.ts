import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analyse, parseFilings, type CompanyRecord, type IssueKind } from '../src/lib/filings/index.ts'

export type Raw = Record<string, unknown>

export const sampleText = readFileSync(new URL('../filings.json', import.meta.url), 'utf8')

export function run(filings: unknown[], company: unknown = 'Test Company'): CompanyRecord {
  const result = parseFilings(JSON.stringify({ company, filings }))
  assert.ok(result.ok, 'expected the file to parse')
  return analyse(result.file)
}

export const kinds = (record: CompanyRecord) => record.issues.map((i) => i.kind)

export function issue(record: CompanyRecord, kind: IssueKind) {
  const found = record.issues.filter((i) => i.kind === kind)
  assert.equal(found.length, 1, `expected one ${kind}, got: ${kinds(record).join(', ') || 'no issues'}`)
  return found[0]
}

export const accounts = (id: string, start: number, revenue: number, extra: Raw = {}): Raw => ({
  id,
  form: 'Accounts',
  filed: `${start + 1}-10-28`,
  financial_year: `${start}-${String((start + 1) % 100).padStart(2, '0')}`,
  unit: 'lakhs',
  revenue,
  profit: revenue / 10,
  ...extra,
})

/** A company with nothing wrong. Revenue grows 10% a year. */
export function healthy(count: number, from = 2010): Raw[] {
  const filings: Raw[] = [
    { id: 'A1', form: 'Incorporation', filed: `${from}-05-02`, financial_year: null, directors: ['Asha', 'Vikram'], capital_inr: 100000 },
  ]
  for (let i = 0; i < count; i++) {
    const start = from + i
    const year = accounts(`A${i * 10 + 10}`, start, Math.round(100 * 1.1 ** i))
    filings.push(year, { id: `A${i * 10 + 11}`, form: 'Annual return', filed: `${start + 1}-11-27`, financial_year: year.financial_year, shareholders: 2 })
  }
  return filings
}

/** Changes fields of the filing with this id. */
export const change = (filings: Raw[], id: string, fields: Raw) => filings.map((f) => (f.id === id ? { ...f, ...fields } : f))
