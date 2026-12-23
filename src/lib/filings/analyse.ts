import type { CompanyRecord, Filing, FilingOf, Issue, Loan, ParsedFile, Unit, YearRecord } from './types.ts'
import { RUPEES_PER, formatDate, formatMoney, groupBy, joinList, yearLabel, yearStart } from './values.ts'

const SEVERITY = { high: 0, medium: 1, low: 2 }
const UNIT_WORD: Record<Unit, string> = { rupees: 'rupees', lakhs: 'lakh', crores: 'crore' }

const ofForm = <F extends Filing['form']>(filings: Filing[], ...forms: F[]) =>
  filings.filter((f): f is FilingOf<F> => (forms as string[]).includes(f.form))

/** Orders by date, then file position. Undated filings go last. */
const byDate = (a: Filing, b: Filing) =>
  (a.filed ?? '9999').localeCompare(b.filed ?? '9999') || a.index - b.index

const labels = (filings: Filing[]) => [...new Set(filings.map((f) => f.label))]
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const isIso = (value: unknown) => typeof value === 'string' && /^\d{4}-/.test(value.trim())

/** Cleans parsed filings and records every problem found. The input is not modified. */
export function analyse(file: ParsedFile): CompanyRecord {
  const issues: Issue[] = []
  const { filings, duplicates } = removeDuplicates(file.filings, issues)
  checkDates(filings, issues)

  const misplaced = findMisplaced(filings)
  const incorporation = ofForm(filings, 'incorporation').sort(byDate)[0] ?? null
  const years = buildYears(filings, incorporation, misplaced, issues)
  const loans = buildLoans(filings, issues)
  const currentDirectors = buildDirectors(filings, issues)
  checkOrder(filings, incorporation, misplaced, issues)

  if (file.setAside.length > 0) {
    issues.push({
      kind: 'set-aside',
      summary: 'Left out of the story, but listed below.',
      severity: 'high',
      confidence: 'certain',
      title: `${plural(file.setAside.length, 'filing')} could not be used`,
      found: file.setAside.slice(0, 5).map((s) => `${s.label}: ${s.reason}`).join(' '),
      action: 'We left these out of the story and listed them with the original filings.',
      filings: file.setAside.map((s) => s.label),
      financialYears: [],
    })
  }

  return {
    company: file.company,
    note: file.note,
    incorporated: incorporation && {
      filed: incorporation.filed,
      capital: incorporation.capital,
      directors: incorporation.directors,
      source: incorporation.label,
    },
    years,
    currentDirectors,
    loans,
    filings,
    duplicates,
    setAside: file.setAside,
    issues: issues.sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity]),
  }
}

/** Same id and same content is a repeat. Same id with different content is kept and reported. */
function removeDuplicates(all: Filing[], issues: Issue[]) {
  const content = (f: Filing) =>
    JSON.stringify(
      Object.entries({ ...f.raw, filed: f.filed ?? f.filedRaw, financial_year: f.financialYear }).sort(([a], [b]) => (a < b ? -1 : 1)),
    )
  const groups = groupBy(all.filter((f) => f.id !== null), (f) => f.id)
  const duplicates = new Set<Filing>()

  for (const group of groups.values()) {
    if (group.length === 1) continue
    const versions = [...groupBy(group, content).values()]
    for (const copies of versions) {
      if (copies.length === 1) continue
      const kept = copies.find((f) => isIso(f.filedRaw)) ?? copies[0]
      copies.filter((f) => f !== kept).forEach((f) => duplicates.add(f))
      const written = [...new Set(copies.map((f) => String(f.filedRaw)))]
      issues.push({
        kind: 'duplicate',
        summary: 'We counted it once.',
        severity: 'low',
        confidence: 'certain',
        title: `${kept.label} appears ${copies.length === 2 ? 'twice' : `${copies.length} times`}`,
        found:
          written.length > 1
            ? `The copies match, except that the date is written as ${joinList(written)}.`
            : 'The copies are identical.',
        action: 'We counted it once.',
        filings: [kept.label],
        financialYears: kept.financialYear ? [kept.financialYear] : [],
      })
    }
    if (versions.length > 1) {
      issues.push({
        kind: 'conflicting-id',
        summary: 'We kept them all.',
        severity: 'medium',
        confidence: 'unsure',
        title: `Different filings share the number ${group[0].label}`,
        found: `${versions.length} filings use this number but do not say the same thing.`,
        action: 'We kept them all, as we cannot tell which number is wrong.',
        filings: [group[0].label],
        financialYears: [],
      })
    }
  }
  return { filings: all.filter((f) => !duplicates.has(f)), duplicates: [...duplicates] }
}

function checkDates(filings: Filing[], issues: Issue[]) {
  const reformatted = filings.filter((f) => f.filed && !isIso(f.filedRaw))
  if (reformatted.length > 0) {
    issues.push({
      kind: 'date-format',
      summary: 'We read them as day, month, year.',
      severity: 'low',
      confidence: 'likely',
      title: 'Dates are written in different ways',
      found: `${plural(reformatted.length, 'date')} did not follow the year-first format, such as ${reformatted[0].filedRaw}.`,
      action: 'We read these as day, month, year.',
      filings: labels(reformatted),
      financialYears: [],
    })
  }
  const unreadable = filings.filter((f) => !f.filed)
  if (unreadable.length > 0) {
    issues.push({
      kind: 'date-unreadable',
      summary: 'We kept the details but show no date.',
      severity: 'medium',
      confidence: 'certain',
      title: `${plural(unreadable.length, 'filing')} ${unreadable.length === 1 ? 'has' : 'have'} no usable date`,
      found: 'The filing date is missing or is not a real date.',
      action: 'We kept the details but do not show a date.',
      filings: labels(unreadable),
      financialYears: [],
    })
  }
}

/**
 * Filing numbers normally rise with time. Finds the fewest filings that break that order:
 * everything outside the longest run of non-decreasing dates.
 */
function findMisplaced(filings: Filing[]): Set<Filing> {
  const ordered = numbered(filings)
  const tails: number[] = []
  const previous: number[] = []
  ordered.forEach(({ filing }, i) => {
    let low = 0
    let high = tails.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (ordered[tails[mid]].filing.filed! <= filing.filed!) low = mid + 1
      else high = mid
    }
    previous[i] = low > 0 ? tails[low - 1] : -1
    tails[low] = i
  })
  const misplaced = new Set(ordered.map((o) => o.filing))
  for (let i = tails.at(-1) ?? -1; i >= 0; i = previous[i]) misplaced.delete(ordered[i].filing)
  return misplaced
}

/** Dated filings with a numeric id, lowest number first. Only compares ids with the same prefix. */
function numbered(filings: Filing[]) {
  const parsed = filings.flatMap((filing) => {
    const match = /^(\D*)(\d+)$/.exec(filing.id ?? '')
    return match && filing.filed ? [{ filing, prefix: match[1], number: Number(match[2]) }] : []
  })
  const groups = [...groupBy(parsed, (p) => p.prefix).values()].sort((a, b) => b.length - a.length)
  return (groups[0] ?? []).sort((a, b) => a.number - b.number || byDate(a.filing, b.filing))
}

/** The dates of the filings numbered just before and just after this one. */
function numberWindow(filing: Filing, filings: Filing[]) {
  const ordered = numbered(filings)
  const at = ordered.findIndex((o) => o.filing === filing)
  const before = at > 0 ? ordered[at - 1].filing : null
  const after = at >= 0 ? (ordered[at + 1]?.filing ?? null) : null
  return before && after && before.filed! <= after.filed! ? { before, after } : null
}

/**
 * What the filing's number suggests about its date. Numbers do not always follow dates, so this is only
 * ever offered as a clue, with an example from the same file when there is one.
 */
function numberClue(filing: Filing, filings: Filing[]): string {
  const window = numberWindow(filing, filings)
  if (!window) return ''
  const others = numbered(filings).map((o) => o.filing).filter((f) => f !== filing)
  const at = others.findIndex((f, i) => i + 1 < others.length && f.filed! > others[i + 1].filed!)
  const { before, after } = window
  return (
    ` The date is probably a typing mistake. One clue is its number, ${filing.label}, which falls between ${before.label} (${formatDate(before.filed!)}) and ${after.label} (${formatDate(after.filed!)}).` +
    (at >= 0
      ? ` It is only a clue, because numbers in this file do not always follow dates: ${others[at].label} is dated ${formatDate(others[at].filed!)}, but ${others[at + 1].label} is dated earlier, ${formatDate(others[at + 1].filed!)}.`
      : ' It is only a clue, not proof.')
  )
}

function buildYears(filings: Filing[], incorporation: FilingOf<'incorporation'> | null, misplaced: Set<Filing>, issues: Issue[]): YearRecord[] {
  const firstExpected = firstFinancialYear(incorporation)
  // A year that ended before the company was formed is a mistake, not the start of a long gap.
  const possible = (f: { financialYear: string }) => firstExpected === null || yearStart(f.financialYear) >= firstExpected - 1
  const accounts = ofForm(filings, 'accounts').filter(possible)
  const returns = ofForm(filings, 'annual-return').filter(possible).sort(byDate)
  const impossible = [...ofForm(filings, 'accounts'), ...ofForm(filings, 'annual-return')].filter((f) => !possible(f))
  if (impossible.length > 0) {
    issues.push({
      kind: 'impossible-year',
      summary: 'Left out of the yearly figures.',
      severity: 'high',
      confidence: 'certain',
      title: `${plural(impossible.length, 'filing')} cover${impossible.length === 1 ? 's' : ''} a year before the company existed`,
      found: `The company was incorporated on ${formatDate(incorporation!.filed!)}, but there are filings for ${joinList([...new Set(impossible.map((f) => f.financialYear))].slice(0, 5))}.`,
      action: 'We left these out of the yearly figures, as we cannot tell which year they belong to.',
      filings: labels(impossible),
      financialYears: [],
    })
  }
  const byYear = groupBy(accounts, (f) => f.financialYear)
  const starts = [...accounts, ...returns].map((f) => yearStart(f.financialYear))
  if (starts.length === 0) return []

  const first = Math.min(...minmax(starts), firstExpected ?? Infinity)
  const last = minmax(starts)[1]

  const years: YearRecord[] = []
  for (let start = first; start <= last; start++) {
    const financialYear = yearLabel(start)
    const versions = (byYear.get(financialYear) ?? []).sort(byVersion)
    const used = versions.at(-1)
    if (versions.length > 1) reportVersions(versions, issues)
    const annualReturn = returns.findLast((f) => f.financialYear === financialYear && f.shareholders !== null)
    years.push({
      financialYear,
      status: used ? 'filed' : 'missing',
      revenue: used?.revenue ?? null,
      profit: used?.profit ?? null,
      asFiled: used ? { revenue: used.revenue, profit: used.profit, unit: used.unit } : null,
      source: used?.label ?? null,
      replaces: versions.slice(0, -1).map((f) => f.label),
      shareholders: annualReturn?.shareholders ?? null,
      shareholdersSource: annualReturn?.label ?? null,
    })
  }

  checkUnits(years, issues)

  const missing = years.filter((y) => y.status === 'missing').map((y) => y.financialYear)
  if (missing.length > 0) {
    issues.push({
      kind: 'missing-accounts',
      summary: 'We left a gap and did not estimate.',
      severity: 'high',
      confidence: 'certain',
      title: missing.length === 1 ? `Accounts for ${missing[0]} are missing` : `Accounts for ${missing.length} years are missing`,
      found: `This file has no usable accounts for ${joinList(missing)}.`,
      action: 'We left a gap and did not estimate the figures. They may have been filed but not included here.',
      filings: [],
      financialYears: missing,
    })
  }

  const units = [...new Set(accounts.map((f) => f.unit))]
  if (units.length > 1) {
    issues.push({
      kind: 'mixed-units',
      summary: 'We converted them to one unit.',
      severity: 'low',
      confidence: 'certain',
      title: 'Amounts are filed in different units',
      found: `The accounts use ${joinList(units)}.`,
      action: 'We converted everything to the same unit so the years can be compared.',
      filings: labels(accounts),
      financialYears: [],
    })
  }

  const returned = new Set(returns.map((f) => f.financialYear))
  const noReturn = years.map((y) => y.financialYear).filter((y) => !returned.has(y))
  if (noReturn.length > 0) {
    issues.push({
      kind: 'missing-returns',
      summary: `We have them for ${years.length - noReturn.length} of ${years.length} years.`,
      severity: 'low',
      confidence: 'certain',
      title: 'Some annual returns are not in this file',
      found: `${years.length - noReturn.length} of ${years.length} years have an annual return. Not in this file: ${joinList(noReturn)}.`,
      action: 'We show shareholder numbers only for the years we have. The others may have been filed but not included here.',
      filings: [],
      financialYears: noReturn,
    })
  }

  checkFilingTimes(accounts, firstExpected, misplaced, issues)
  return years
}

const minmax = (values: number[]) =>
  values.reduce(([low, high], v) => [Math.min(low, v), Math.max(high, v)], [Infinity, -Infinity])

/**
 * The financial year of the first accounts we expect. A company formed from January to March may run
 * its first year to the following March, so the calendar year works for every month.
 */
const firstFinancialYear = (incorporation: FilingOf<'incorporation'> | null) =>
  incorporation?.filed ? Number(incorporation.filed.slice(0, 4)) : null

/** The best version sorts last: marked revised first, then the most recently filed. */
const byVersion = (a: FilingOf<'accounts'>, b: FilingOf<'accounts'>) =>
  Number(a.revised) - Number(b.revised) || (a.filed ?? '').localeCompare(b.filed ?? '') || a.index - b.index

function reportVersions(versions: FilingOf<'accounts'>[], issues: Issue[]) {
  const used = versions.at(-1)!
  const earlier = versions.at(-2)!
  const change = (name: string, from: number, to: number) =>
    from === to ? `${name} did not change` : `${name} went from ${formatMoney(from)} to ${formatMoney(to)}`
  issues.push({
    kind: 'revised-accounts',
    summary: used.revised ? 'We used the revised version.' : 'We used the most recent version.',
    severity: 'medium',
    confidence: used.revised ? 'certain' : 'likely',
    title: `Accounts for ${used.financialYear} were filed ${versions.length === 2 ? 'twice' : `${versions.length} times`}`,
    found: `Between ${earlier.label} and ${used.label}, ${change('revenue', earlier.revenue, used.revenue)} and ${change('profit', earlier.profit, used.profit)}.`,
    action: used.revised ? 'We used the version marked as revised.' : 'None is marked as revised, so we used the most recent one.',
    filings: labels(versions),
    financialYears: [used.financialYear],
  })
}

/**
 * Finds revenue filed in the wrong unit: at least ten times away from the years on both sides, in the
 * same direction, where another unit would fit. The first and last years have one neighbour, and a real
 * jump is possible, so those are only flagged and never changed.
 */
function checkUnits(years: YearRecord[], issues: Issue[]) {
  const filed = years.filter((y) => y.revenue !== null && y.revenue > 0)
  const revenue = (i: number) => filed[i].revenue!
  const distance = (a: number, b: number) => Math.abs(Math.log10(a / b))

  const betterUnit = (i: number, neighbours: number[]): Unit | null => {
    const [low, high] = minmax(neighbours)
    const { unit } = filed[i].asFiled!
    const middle = Math.sqrt(low * high)
    const options = (Object.keys(RUPEES_PER) as Unit[])
      .filter((u) => u !== unit)
      .map((u) => ({ unit: u, value: (revenue(i) / RUPEES_PER[unit]) * RUPEES_PER[u] }))
      .filter((o) => o.value >= low / 3 && o.value <= high * 3)
      .sort((a, b) => distance(a.value, middle) - distance(b.value, middle))
    return options[0]?.unit ?? null
  }

  // Fix the clearest case first, since one wrong year can make its neighbours look wrong too.
  const fixed = new Set<number>()
  for (;;) {
    let worst: { i: number; unit: Unit; score: number } | null = null
    for (let i = 1; i < filed.length - 1; i++) {
      if (fixed.has(i)) continue
      const [before, value, after] = [revenue(i - 1), revenue(i), revenue(i + 1)]
      if (!(value * 10 <= Math.min(before, after) || value >= Math.max(before, after) * 10)) continue
      const unit = betterUnit(i, [before, after])
      if (!unit) continue
      const nearby = [i - 2, i - 1, i + 1, i + 2].filter((j) => j >= 0 && j < filed.length).map(revenue).sort((a, b) => a - b)
      const middle = nearby.length >> 1
      const median = nearby.length % 2 ? nearby[middle] : Math.sqrt(nearby[middle - 1] * nearby[middle])
      const score = distance(value, median)
      if (!worst || score > worst.score) worst = { i, unit, score }
    }
    if (!worst) break
    fixed.add(worst.i)
    applyUnit(filed[worst.i], worst.unit, filed[worst.i - 1], filed[worst.i + 1], issues)
  }

  if (filed.length < 2) return
  for (const [i, neighbour] of [[0, 1], [filed.length - 1, filed.length - 2]]) {
    if (distance(revenue(i), revenue(neighbour)) < Math.log10(50)) continue
    const unit = betterUnit(i, [revenue(neighbour)])
    if (!unit) continue
    const year = filed[i]
    issues.push({
      kind: 'unit-suspect',
      summary: 'Shown as filed, so read it with care.',
      severity: 'high',
      confidence: 'unsure',
      title: `Revenue for ${year.financialYear} may be in the wrong unit`,
      found: `It is filed as ${formatMoney(year.revenue!)}, against ${formatMoney(revenue(neighbour))} in ${filed[neighbour].financialYear}. It would fit better in ${UNIT_WORD[unit]}.`,
      action: 'We show it as filed, because there is only one nearby year to compare it with.',
      filings: [year.source!],
      financialYears: [year.financialYear],
    })
  }
}

function applyUnit(year: YearRecord, unit: Unit, before: YearRecord, after: YearRecord, issues: Issue[]) {
  const filed = year.asFiled!
  const factor = RUPEES_PER[unit] / RUPEES_PER[filed.unit]
  year.revenue = Math.round(filed.revenue * factor)
  year.profit = Math.round(filed.profit * factor)
  year.status = 'corrected'
  issues.push({
    kind: 'unit-corrected',
    summary: `Filed as ${formatMoney(filed.revenue)}, read as ${formatMoney(year.revenue)}.`,
    severity: 'high',
    confidence: 'likely',
    title: `Revenue for ${year.financialYear} looks filed in the wrong unit`,
    found: `It is filed as ${formatMoney(filed.revenue)}, but revenue was ${formatMoney(before.revenue!)} in ${before.financialYear} and ${formatMoney(after.revenue!)} in ${after.financialYear}.`,
    action: `We read it as ${UNIT_WORD[unit]}, not ${UNIT_WORD[filed.unit]}: revenue of ${formatMoney(year.revenue)} and ${year.profit < 0 ? 'a loss' : 'profit'} of ${formatMoney(Math.abs(year.profit))}. This is our correction, not the company’s.`,
    filings: [year.source!],
    financialYears: [year.financialYear],
  })
}

/** Accounts are normally due 30 days after an AGM held by 30 September. A first AGM may be held by 31 December. */
function checkFilingTimes(accounts: FilingOf<'accounts'>[], firstExpected: number | null, misplaced: Set<Filing>, issues: Issue[]) {
  const originals = [...groupBy(accounts.filter((f) => f.filed), (f) => f.financialYear).values()].map((group) => group.sort(byDate)[0])
  const firstYear = firstExpected ?? minmax(originals.map((f) => yearStart(f.financialYear)))[0]

  for (const filing of originals) {
    const start = yearStart(filing.financialYear)
    const base = { filings: [filing.label], financialYears: [filing.financialYear] }
    if (filing.filed! <= `${start + 1}-03-31`) {
      issues.push({
        ...base,
        kind: 'early-accounts',
        summary: 'Figures used. The date may be wrong.',
        severity: 'medium',
        confidence: 'certain',
        title: `Accounts for ${filing.financialYear} are dated before the year ended`,
        found: `They are dated ${formatDate(filing.filed!)}, but the year ended on 31 March ${start + 1}.`,
        action: 'We used the figures, but the date or the year is probably wrong.',
      })
      continue
    }
    const due = start <= firstYear ? `${start + 2}-01-30` : `${start + 1}-10-30`
    if (filing.filed! <= due) continue
    const covid = start === 2019 || start === 2020
    issues.push({
      ...base,
      kind: 'late-accounts',
      summary: covid ? 'May be covered by a Covid extension.' : 'The company may have had an extension.',
      severity: 'low',
      confidence: 'unsure',
      title: `Accounts for ${filing.financialYear} were filed later than usual`,
      found:
        `They were filed on ${formatDate(filing.filed!)}. The usual deadline is around ${formatDate(due)}.` +
        (misplaced.has(filing) ? ' The date is also out of step with the filing numbers around it.' : ''),
      action: covid
        ? 'We used the figures. Deadlines were extended during Covid, so this may not have been late.'
        : 'We used the figures. The company may have had an extension, so we do not call it a default.',
    })
  }
}

function buildLoans(filings: Filing[], issues: Issue[]): Loan[] {
  const key = (f: FilingOf<'loan-registered' | 'loan-repaid'>) => `${f.lender.toLowerCase()}|${f.amount}`
  const open = ofForm(filings, 'loan-registered').sort(byDate)
  const repaid = ofForm(filings, 'loan-repaid').sort(byDate)
  const loans = new Map(
    open.map((f): [Filing, Loan] => [
      f,
      { lender: f.lender, amount: f.amount, registered: f.filed, repaid: null, status: 'open', filings: [f.label] },
    ]),
  )
  const settle = (repayment: (typeof repaid)[number], start: (typeof open)[number], uncertain: boolean) => {
    const loan = loans.get(start)!
    loan.repaid = repayment.filed
    loan.status = uncertain ? 'repaid-date-uncertain' : 'repaid'
    loan.filings.push(repayment.label)
  }
  const waiting = (f: Filing) => loans.get(f)!.status === 'open'

  // Pair repayments that make sense first, so an impossible date cannot take another loan's place.
  const unpaired = repaid.filter((r) => {
    const start = open.find((o) => waiting(o) && key(o) === key(r) && o.filed && r.filed && o.filed <= r.filed)
    if (start) settle(r, start, false)
    return !start
  })
  for (const r of unpaired) {
    const start = open.find((o) => waiting(o) && key(o) === key(r))
    if (!start) {
      issues.push({
        kind: 'loan-unmatched',
        summary: 'Listed, but not linked to a loan.',
        severity: 'medium',
        confidence: 'unsure',
        title: 'A loan repayment has no matching loan',
        found: `${r.label} says ${formatMoney(r.amount)} was repaid to ${r.lender}, but no loan of that amount from them is waiting to be repaid.`,
        action: 'We list the repayment but do not link it to a loan.',
        filings: [r.label],
        financialYears: [],
      })
      continue
    }
    settle(r, start, true)
    if (!start.filed || !r.filed) continue // Already reported as an unreadable date.
    issues.push({
      kind: 'loan-order',
      summary: 'Shown as repaid, with the date uncertain.',
      severity: 'high',
      confidence: 'likely',
      title: 'A loan is repaid before it begins',
      found: `The ${formatMoney(r.amount)} loan from ${r.lender} is marked repaid on ${formatDate(r.filed)}, but was only registered on ${formatDate(start.filed)}.${numberClue(r, filings)}`,
      action: 'We show the loan as repaid, with the repayment date uncertain. We did not guess a new date.',
      filings: [start.label, r.label],
      financialYears: [],
    })
  }
  return [...loans.values()]
}

function buildDirectors(filings: Filing[], issues: Issue[]): string[] {
  const directors = new Map<string, string>()
  const report = (filing: Filing, title: string, found: string) =>
    issues.push({
      kind: 'director-mismatch',
      summary: 'An earlier filing may be missing.',
      severity: 'medium',
      confidence: 'unsure',
      title,
      found,
      action: 'We show the filing as it is. An earlier filing may be missing from this file.',
      filings: [filing.label],
      financialYears: [],
    })

  for (const f of ofForm(filings, 'incorporation', 'director-joined', 'director-left').sort(byDate)) {
    if (f.form === 'incorporation') {
      f.directors.forEach((name) => directors.set(name.toLowerCase(), name))
    } else if (f.form === 'director-joined') {
      if (directors.has(f.name.toLowerCase())) report(f, `${f.name} joined twice`, `${f.label} says ${f.name} joined, but they were already a director.`)
      directors.set(f.name.toLowerCase(), f.name)
    } else if (!directors.delete(f.name.toLowerCase())) {
      report(f, `${f.name} left without joining`, `${f.label} says ${f.name} left, but no filing shows them as a director.`)
    }
  }
  return [...directors.values()]
}

/** Reports impossible or out-of-step dates that no other check has already explained. */
function checkOrder(filings: Filing[], incorporation: Filing | null, misplaced: Set<Filing>, issues: Issue[]) {
  const explained = new Set(
    issues.filter((i) => ['loan-order', 'late-accounts', 'early-accounts'].includes(i.kind)).flatMap((i) => i.filings),
  )
  const early = filings.filter((f) => f.filed && incorporation?.filed && f.filed < incorporation.filed)
  if (early.length > 0) {
    issues.push({
      kind: 'before-incorporation',
      summary: 'The dates are probably wrong.',
      severity: 'high',
      confidence: 'likely',
      title: `${plural(early.length, 'filing')} dated before the company existed`,
      found: `The company was incorporated on ${formatDate(incorporation!.filed!)}, but ${joinList(labels(early).slice(0, 5))} ${early.length === 1 ? 'is' : 'are'} dated earlier.`,
      action: 'We kept the details, but the dates are probably wrong.',
      filings: labels(early),
      financialYears: [],
    })
  }
  const rest = [...misplaced].filter((f) => !explained.has(f.label) && !early.includes(f))
  if (rest.length > 0) {
    issues.push({
      kind: 'date-order',
      summary: 'We kept the dates as filed.',
      severity: 'low',
      confidence: 'unsure',
      title: 'Some dates are out of step with their filing numbers',
      found: `Filing numbers normally rise with time, but not for ${joinList(labels(rest).slice(0, 5))}.${rest.length === 1 ? numberClue(rest[0], filings) : ''}`,
      action: 'We kept the dates as filed.',
      filings: labels(rest),
      financialYears: [],
    })
  }
}
