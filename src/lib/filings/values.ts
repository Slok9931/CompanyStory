import type { Unit } from './types.ts'

export const RUPEES_PER: Record<Unit, number> = { rupees: 1, lakhs: 1e5, crores: 1e7 }

/**
 * Above this, a rupee figure cannot be a real company's revenue, profit or loan.
 * India's largest company by revenue files about ₹10 lakh crore (1e13), so the
 * ceiling leaves room for one ten times its size.
 */
export const PLAUSIBLE_LIMIT = 1e14

/** A figure too large to be real, or not a finite number. */
export const isImplausible = (rupees: number) => !Number.isFinite(rupees) || Math.abs(rupees) > PLAUSIBLE_LIMIT

/** Stands in for a figure we will not print. */
export const IMPLAUSIBLE = 'an implausible figure (not shown)'

const UNIT_NAMES: Record<string, Unit> = {
  rupee: 'rupees', rupees: 'rupees', inr: 'rupees',
  lakh: 'lakhs', lakhs: 'lakhs', lac: 'lakhs', lacs: 'lakhs',
  crore: 'crores', crores: 'crores', cr: 'crores',
}

export const parseUnit = (value: unknown): Unit | null =>
  typeof value === 'string' && Object.hasOwn(UNIT_NAMES, value.trim().toLowerCase())
    ? UNIT_NAMES[value.trim().toLowerCase()]
    : null

/** Accepts numbers and plain numeric text such as "18,40,000". */
export function parseNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string' || !/^-?\d[\d,]*(\.\d+)?$/.test(value.trim())) return null
  return Number(value.replaceAll(',', ''))
}

export const parseText = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null

const pad = (n: number) => String(n).padStart(2, '0')

/** Reads YYYY-MM-DD and day-first DD/MM/YYYY (the Indian order). Rejects dates that do not exist. */
export function parseDate(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  const dayFirst = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value.trim())
  if (!iso && !dayFirst) return null
  const [y, m, d] = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : [Number(dayFirst![3]), Number(dayFirst![2]), Number(dayFirst![1])]
  const date = new Date(Date.UTC(y, m - 1, d))
  if (y < 1800 || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null
  return `${y}-${pad(m)}-${pad(d)}`
}

/** "2016-17" from its first calendar year. */
export const yearLabel = (start: number) => `${start}-${pad((start + 1) % 100)}`

export const yearStart = (financialYear: string) => Number(financialYear.slice(0, 4))

/** Reads "2016-17", "2016-2017" and "FY 2016-17". The two years must follow each other. */
export function parseFinancialYear(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const match = /^(?:FY\s*)?((?:18|19|20)\d{2})\s*[-–/]\s*(\d{4}|\d{2})$/i.exec(value.trim())
  if (!match) return null
  const start = Number(match[1])
  const end = match[2].length === 4 ? Number(match[2]) : (start + 1) % 100
  const consistent = match[2].length === 4 ? end === start + 1 : Number(match[2]) === end
  return consistent ? yearLabel(start) : null
}

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

/** Rupees as "₹8.91 crore", "₹96.4 lakh" or "₹45,000". */
export function formatMoney(rupees: number): string {
  if (isImplausible(rupees)) return IMPLAUSIBLE
  const size = Math.abs(rupees)
  const text =
    size >= 1e7 ? `${number.format(size / 1e7)} crore`
    : size >= 1e5 ? `${number.format(size / 1e5)} lakh`
    : number.format(size)
  return `${rupees < 0 ? '−' : ''}₹${text}`
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2019-06-30" as "30 June 2019". */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** "a", "a and b", "a, b and c". */
export const joinList = (items: string[]) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`

/** Like Map.groupBy, which older phone browsers lack. */
export function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>()
  for (const item of items) {
    const group = groups.get(key(item))
    if (group) group.push(item)
    else groups.set(key(item), [item])
  }
  return groups
}
