import type { FileError, Filing, ParseResult, SetAside } from './types.ts'
import { RUPEES_PER, parseDate, parseFinancialYear, parseNumber, parseText, parseUnit } from './values.ts'

const MAX_CHARACTERS = 2_000_000

const FORMS: Record<string, Filing['form']> = {
  accounts: 'accounts',
  'annual return': 'annual-return',
  incorporation: 'incorporation',
  'share allotment': 'allotment',
  'loan registered': 'loan-registered',
  'loan repaid': 'loan-repaid',
  'director joined': 'director-joined',
  'director left': 'director-left',
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const fail = (code: FileError['code'], title: string, message: string): ParseResult => ({
  ok: false,
  error: { code, title, message },
})

/** Reads one filing. Returns a plain-language reason when it cannot be used. */
function readFiling(raw: unknown, index: number): Filing | string {
  if (!isObject(raw)) return 'It is not a filing record.'
  const formName = parseText(raw.form)
  if (!formName) return 'It does not say which form it is.'

  const id = typeof raw.id === 'number' ? String(raw.id) : parseText(raw.id)
  const financialYear = parseFinancialYear(raw.financial_year)
  const base = {
    index,
    id,
    label: id ?? `filing ${index + 1} in the file`,
    formName,
    filed: parseDate(raw.filed),
    filedRaw: raw.filed,
    financialYear,
    raw,
  }
  const key = formName.toLowerCase()
  const form = Object.hasOwn(FORMS, key) ? FORMS[key] : 'other'

  switch (form) {
    case 'accounts': {
      const unit = parseUnit(raw.unit)
      const revenue = parseNumber(raw.revenue)
      const profit = parseNumber(raw.profit)
      if (!financialYear) return 'Its financial year is missing or unreadable.'
      if (!unit) return 'It does not say whether amounts are in rupees, lakhs or crores.'
      if (revenue === null || profit === null) return 'Its revenue or profit is missing or not a number.'
      if (revenue < 0) return 'Its revenue is below zero.'
      return {
        ...base,
        form,
        financialYear,
        unit,
        revenue: Math.round(revenue * RUPEES_PER[unit]),
        profit: Math.round(profit * RUPEES_PER[unit]),
        revised: /revis/i.test(parseText(raw.note) ?? ''),
      }
    }
    case 'annual-return':
      if (!financialYear) return 'Its financial year is missing or unreadable.'
      return { ...base, form, financialYear, shareholders: parseNumber(raw.shareholders) }
    case 'incorporation':
      return {
        ...base,
        form,
        directors: Array.isArray(raw.directors) ? raw.directors.map(parseText).filter((name) => name !== null) : [],
        capital: parseNumber(raw.capital_inr),
      }
    case 'allotment': {
      const raised = parseNumber(raw.raised_inr)
      if (raised === null) return 'The amount raised is missing or not a number.'
      return { ...base, form, raised, shares: parseNumber(raw.shares) }
    }
    case 'loan-registered':
    case 'loan-repaid': {
      const amount = parseNumber(raw.amount_inr)
      if (amount === null) return 'The loan amount is missing or not a number.'
      return { ...base, form, amount, lender: parseText(raw.lender) ?? 'Unnamed lender' }
    }
    case 'director-joined':
    case 'director-left': {
      const name = parseText(raw.name)
      if (!name) return 'It does not name the director.'
      return { ...base, form, name }
    }
    default:
      return { ...base, form: 'other' }
  }
}

/** Turns file text into filings, or into an error a non-technical reader can act on. */
export function parseFilings(text: string): ParseResult {
  if (text.trim() === '') return fail('empty', 'This file is empty', 'Choose a JSON file that contains a company’s filings.')
  if (text.length > MAX_CHARACTERS) return fail('too-large', 'This file is too large', 'Choose a file under about 2 MB, for one company.')

  let data: unknown
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return fail('not-json', 'We could not read this file', 'It is not valid JSON. It may be cut off, or be a different type of file.')
  }

  if (!isObject(data) || !Array.isArray(data.filings)) {
    return fail('wrong-shape', 'This does not look like a filings file', 'We expected a company name and a list called “filings”.')
  }
  if (data.filings.length === 0) return fail('no-filings', 'There are no filings here yet', 'The file is valid, but its list of filings is empty.')

  const filings: Filing[] = []
  const setAside: SetAside[] = []
  data.filings.forEach((raw: unknown, index) => {
    const result = readFiling(raw, index)
    if (typeof result !== 'string') return filings.push(result)
    const id = isObject(raw) ? (typeof raw.id === 'number' ? String(raw.id) : parseText(raw.id)) : null
    setAside.push({ index, label: id ?? `filing ${index + 1} in the file`, reason: result, raw })
  })
  if (filings.length === 0) {
    return fail('no-usable-filings', 'We could not use any of these filings', `For example, ${setAside[0].label}: ${setAside[0].reason}`)
  }
  return { ok: true, file: { company: parseText(data.company), note: parseText(data.note), filings, setAside } }
}
