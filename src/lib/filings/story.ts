import type { CompanyRecord, Filing, YearRecord } from './types.ts'
import { formatMoney, joinList, yearLabel } from './values.ts'

export interface Chapter {
  financialYear: string
  title: string
  sentences: string[]
  /** Labels of the filings behind this chapter. */
  sources: string[]
  tone: 'good' | 'bad' | 'gap' | 'plain'
}

type FiledYear = YearRecord & { revenue: number; profit: number }

export const hasAccounts = (year: YearRecord): year is FiledYear => year.revenue !== null && year.profit !== null

/** "Tarangini Packaging Private Limited" as "Tarangini Packaging". */
export const shortName = (name: string) =>
  name.replace(/[\s,]+((private|pvt\.?)\s+)?(limited|ltd\.?|llp)\.?$/i, '').trim() || name

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const inWords = (n: number) => NUMBERS[n] ?? String(n)
const years = (n: number) => `${inWords(n)} ${n === 1 ? 'year' : 'years'}`
const start = (year: { financialYear: string }) => Number(year.financialYear.slice(0, 4))

const profitText = (profit: number) =>
  profit > 0 ? `a profit of ${formatMoney(profit)}` : profit < 0 ? `a loss of ${formatMoney(-profit)}` : 'neither a profit nor a loss'

/** The story in two or three sentences. */
export function summarise(record: CompanyRecord): string[] {
  // A very long name would crowd out the story. The full name is shown above it.
  const short = record.company ? shortName(record.company) : ''
  const name = short && short.length <= 40 ? short : 'This company'
  const filed = record.years.filter(hasAccounts)
  if (filed.length === 0) return [`${name} has no accounts in this file, so we cannot show how it has performed.`]

  const first = filed[0]
  const last = filed.at(-1)!
  if (filed.length === 1) return [`${name} reported revenue of ${formatMoney(last.revenue)} and ${profitText(last.profit)} in ${last.financialYear}.`]

  const span = years(start(last) - start(first))
  const verb = last.revenue > first.revenue ? 'grew' : last.revenue < first.revenue ? 'shrank' : null
  const opening = verb
    ? `${name} ${verb} from ${formatMoney(first.revenue)} in revenue to ${formatMoney(last.revenue)} in ${span}.`
    : `${name} has the same revenue as ${span} ago: ${formatMoney(last.revenue)}.`

  const losses = filed.filter((y) => y.profit < 0).map((y) => y.financialYear)
  const latest = `It made ${profitText(last.profit)} in ${last.financialYear}`
  if (losses.length === 0) return [opening, `${latest} and has no loss-making year on file.`]
  const earlier = losses.filter((y) => y !== last.financialYear)
  if (earlier.length === 0) return [opening, `${latest}, its only loss on file.`]
  const listed = earlier.length <= 3 ? `in ${joinList(earlier)}` : `in ${inWords(earlier.length)} earlier years`
  return [opening, last.profit < 0 ? `${latest}, after losses ${listed}.` : `${latest}, after ${earlier.length === 1 ? 'a loss' : 'losses'} ${listed}.`]
}

function revenueChange(now: number, before: number): string {
  if (before <= 0) return now > 0 ? `Revenue started, reaching ${formatMoney(now)}` : 'There was no revenue'
  const ratio = now / before
  const to = `to ${formatMoney(now)}`
  if (now === 0) return `Revenue fell to nothing, from ${formatMoney(before)}`
  if (ratio >= 2.95) {
    const times = Math.round(ratio)
    // A thousandfold jump is already hard to believe; a bigger one is a typo in the file, not a rate of growth.
    if (times > 1000) return `Revenue grew more than a thousandfold, reaching ${formatMoney(now)}`
    return `Revenue grew to about ${inWords(times)} times the year before, reaching ${formatMoney(now)}`
  }
  if (ratio >= 2.05) return `Revenue more than doubled ${to}`
  if (ratio >= 1.95) return `Revenue doubled ${to}`
  const percent = Math.round(Math.abs(ratio - 1) * 100)
  if (percent === 0) return `Revenue held steady at ${formatMoney(now)}`
  return `Revenue ${ratio > 1 ? 'rose' : 'fell'} ${percent}% ${to}`
}

function profitChange(now: number, before: number | null): string {
  if (before !== null && before >= 0 && now < 0) return `the company slipped to ${profitText(now)}`
  if (before !== null && before < 0 && now > 0) return `the company moved into profit, making ${formatMoney(now)}`
  return `the company made ${profitText(now)}`
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** One chapter per financial year, oldest first. */
export function tellStory(record: CompanyRecord): Chapter[] {
  const events = new Map<string, Filing[]>()
  for (const filing of record.filings) {
    if (!filing.filed || filing.form === 'accounts' || filing.form === 'annual-return') continue
    // A repayment with an impossible date is told with its loan instead.
    if (record.loans.some((l) => l.status === 'repaid-date-uncertain' && l.filings.includes(filing.label))) {
      if (filing.form === 'loan-repaid') continue
    }
    const [year, month] = filing.filed.split('-').map(Number)
    const key = yearLabel(month >= 4 ? year : year - 1)
    events.set(key, [...(events.get(key) ?? []), filing])
  }

  const byYear = new Map(record.years.map((y) => [y.financialYear, y]))
  const labels = [...new Set([...byYear.keys(), ...events.keys()])].sort()
  let previous: FiledYear | null = null
  let lastReturn: YearRecord | null = null

  return labels.map((financialYear) => {
    const year = byYear.get(financialYear)
    const happened = (events.get(financialYear) ?? []).sort((a, b) => a.filed!.localeCompare(b.filed!) || a.index - b.index)
    const told = happened.map((f) => tellEvent(f, record))
    const sentences = told.map((t) => t.sentence)
    const sources = happened.map((f) => f.label)
    let title = ''
    let tone: Chapter['tone'] = 'plain'

    if (year && hasAccounts(year)) {
      const adjacent = previous !== null && start(previous) === start(year) - 1
      if (!previous) {
        sentences.push(`Its first accounts show revenue of ${formatMoney(year.revenue)} and ${profitText(year.profit)}.`)
        title = 'First accounts'
      } else if (adjacent) {
        sentences.push(`${revenueChange(year.revenue, previous.revenue)}, and ${profitChange(year.profit, previous.profit)}.`)
        title = yearTitle(year, previous)
      } else {
        sentences.push(
          `Revenue was ${formatMoney(year.revenue)}, against ${formatMoney(previous.revenue)} in ${previous.financialYear}, the last year we have. ${capital(`the company made ${profitText(year.profit)}`)}.`,
        )
        title = year.profit < 0 ? 'A loss-making year' : year.profit > 0 && previous.profit < 0 ? 'Back in profit' : year.revenue > previous.revenue ? 'Larger after the gap' : 'Accounts resume'
      }
      if (year.status === 'corrected') sentences.push('We corrected the unit on these figures.')
      if (year.replaces.length > 0) sentences.push('The accounts were filed more than once, and we used the latest version.')
      tone = year.profit < 0 ? 'bad' : 'good'
      sources.push(year.source!)
      previous = year
    } else if (year) {
      sentences.push('There are no usable accounts for this year in the file, so we do not know how it went.')
      title = 'No accounts to show'
      tone = 'gap'
    }

    let event = told.find((t) => t.title)?.title
    if (year && year.shareholders !== null) {
      const before: YearRecord | null = lastReturn
      if (before && before.shareholders !== year.shareholders) {
        const adjacent = start(before) === start(year) - 1
        sentences.push(
          adjacent
            ? `The number of shareholders went from ${before.shareholders} to ${year.shareholders} since the year before.`
            : `The number of shareholders went from ${before.shareholders} in ${before.financialYear} to ${year.shareholders} in ${financialYear}. The file does not show when or how this happened.`,
        )
        sources.push(before.shareholdersSource!, year.shareholdersSource!)
        event ??= `Shareholders go from ${before.shareholders} to ${year.shareholders}`
      }
      lastReturn = year
    }
    const isFirst = happened.some((f) => f.form === 'incorporation')
    if (event) title = isFirst || !title || title === 'First accounts' ? event : `${title}, ${event.charAt(0).toLowerCase()}${event.slice(1)}`
    return { financialYear, title: title || 'Other filings', sentences, sources: [...new Set(sources)], tone }
  })
}

function yearTitle(year: FiledYear, previous: FiledYear): string {
  if (year.profit < 0) return previous.profit < 0 ? 'Another loss' : 'A loss-making year'
  if (previous.profit < 0 && year.profit > 0) return 'Into profit'
  const ratio = previous.revenue > 0 ? year.revenue / previous.revenue : 1
  const percent = Math.round(Math.abs(ratio - 1) * 100)
  if (ratio >= 2.05) return 'Revenue more than doubles'
  if (ratio >= 1.95) return 'Revenue doubles'
  if (ratio >= 1.05) return `Revenue up ${percent}%`
  if (ratio <= 0.95) return `Revenue down ${percent}%`
  return 'A steady year'
}

function tellEvent(filing: Filing, record: CompanyRecord): { sentence: string; title?: string } {
  switch (filing.form) {
    case 'incorporation': {
      const people = filing.directors.length > 0 ? ` with ${joinList(filing.directors)} as ${filing.directors.length === 1 ? 'director' : 'directors'}` : ''
      const money = filing.capital !== null ? `${people ? ' and' : ' with'} ${formatMoney(filing.capital)} in capital` : ''
      return { title: 'The company is formed', sentence: `The company was formed${people}${money}.` }
    }
    case 'allotment':
      return {
        title: `Raises ${formatMoney(filing.raised)}`,
        sentence: `It raised ${formatMoney(filing.raised)}${filing.shares ? ` by issuing ${filing.shares.toLocaleString('en-IN')} shares` : ' by issuing shares'}.`,
      }
    case 'loan-registered': {
      const loan = record.loans.find((l) => l.filings.includes(filing.label))
      const later = loan?.status === 'repaid-date-uncertain' ? ' It has since been repaid, but the date on file cannot be right.' : ''
      return { title: `Borrows ${formatMoney(filing.amount)}`, sentence: `It took a ${formatMoney(filing.amount)} loan from ${filing.lender}.${later}` }
    }
    case 'loan-repaid':
      return { title: 'Repays a loan', sentence: `It repaid ${formatMoney(filing.amount)} to ${filing.lender}.` }
    case 'director-joined':
      return { title: 'New director', sentence: `${filing.name} joined as a director.` }
    case 'director-left':
      return { sentence: `${filing.name} left as a director.` }
    default:
      return { sentence: `It filed a form called “${filing.formName}”.` }
  }
}

export interface Fact {
  label: string
  value: string
  detail: string
  negative?: boolean
}

/** The four figures under the headline. */
export function keyFacts(record: CompanyRecord): Fact[] {
  const facts: Fact[] = []
  const last = record.years.filter(hasAccounts).at(-1)
  if (last) {
    facts.push(
      { label: 'Revenue', value: formatMoney(last.revenue), detail: last.financialYear },
      { label: last.profit < 0 ? 'Loss' : 'Profit', value: formatMoney(Math.abs(last.profit)), detail: last.financialYear, negative: last.profit < 0 },
    )
  }
  const directors = record.currentDirectors
  if (directors.length > 0) {
    const shown = directors.length > 3 ? `${directors.slice(0, 2).join(', ')} and ${directors.length - 2} more` : joinList(directors)
    facts.push({ label: 'Directors now', value: String(directors.length), detail: shown })
  }
  if (record.loans.length > 0) {
    const open = record.loans.filter((l) => l.status === 'open')
    const owed = open.reduce((sum, l) => sum + l.amount, 0)
    const uncertain = record.loans.some((l) => l.status === 'repaid-date-uncertain')
    facts.push({
      label: 'Loans',
      value: open.length > 0 ? formatMoney(owed) : 'All repaid',
      detail: open.length > 0 ? 'registered and not marked repaid' : uncertain ? 'repayment date is unclear' : 'nothing outstanding on file',
    })
  }
  return facts
}
