import type { YearRecord } from './filings/types.ts'

export interface Scale {
  /** Empty for plain rupees. */
  unit: 'crore' | 'lakh' | ''
  /** Rupees in one unit. */
  size: number
  /** True when every value is zero, so there is nothing to scale. */
  flat: boolean
}

/** Picks the unit for one chart from its own values, so small figures never round down to zero. */
export function chartScale(values: (number | null)[]): Scale {
  const largest = values.reduce<number>((max, v) => Math.max(max, Math.abs(v ?? 0)), 0)
  if (largest >= 1e7) return { unit: 'crore', size: 1e7, flat: false }
  if (largest >= 1e5) return { unit: 'lakh', size: 1e5, flat: false }
  return { unit: '', size: 1, flat: largest === 0 }
}

/** The chart's description for screen readers. */
export function chartDescription(years: Pick<YearRecord, 'financialYear'>[]): string {
  const first = years[0].financialYear
  const last = years.at(-1)!.financialYear
  const period = first === last ? `for ${first}` : `from ${first} to ${last}`
  return `Bar charts of revenue and profit ${period}. The same figures are in the table view.`
}
