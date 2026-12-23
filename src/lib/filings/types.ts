export type Unit = 'rupees' | 'lakhs' | 'crores'

interface FilingBase {
  /** Position in the source file, from 0. */
  index: number
  id: string | null
  /** The id, or a readable stand-in when the filing has none. */
  label: string
  formName: string
  /** Filing date as YYYY-MM-DD, or null when missing or unreadable. */
  filed: string | null
  filedRaw: unknown
  financialYear: string | null
  /** The filing exactly as supplied. Never modified. */
  raw: Record<string, unknown>
}

/** All money is in rupees, whatever unit it was filed in. */
export type Filing = FilingBase &
  (
    | { form: 'accounts'; financialYear: string; unit: Unit; revenue: number; profit: number; revised: boolean }
    | { form: 'annual-return'; financialYear: string; shareholders: number | null }
    | { form: 'incorporation'; directors: string[]; capital: number | null }
    | { form: 'allotment'; shares: number | null; raised: number }
    | { form: 'loan-registered'; lender: string; amount: number }
    | { form: 'loan-repaid'; lender: string; amount: number }
    | { form: 'director-joined'; name: string }
    | { form: 'director-left'; name: string }
    | { form: 'other' }
  )

export type FilingOf<F extends Filing['form']> = Extract<Filing, { form: F }>

export interface SetAside {
  index: number
  label: string
  reason: string
  raw: unknown
}

export interface ParsedFile {
  company: string | null
  note: string | null
  filings: Filing[]
  /** Filings we could not use. They are listed, never silently dropped. */
  setAside: SetAside[]
}

export interface FileError {
  code: 'empty' | 'too-large' | 'not-json' | 'wrong-shape' | 'no-filings' | 'no-usable-filings'
  title: string
  message: string
}

export type ParseResult = { ok: true; file: ParsedFile } | { ok: false; error: FileError }

export type IssueKind =
  | 'unit-corrected'
  | 'unit-suspect'
  | 'missing-accounts'
  | 'loan-order'
  | 'loan-unmatched'
  | 'revised-accounts'
  | 'duplicate'
  | 'conflicting-id'
  | 'date-format'
  | 'date-unreadable'
  | 'date-order'
  | 'mixed-units'
  | 'missing-returns'
  | 'late-accounts'
  | 'early-accounts'
  | 'before-incorporation'
  | 'impossible-year'
  | 'director-mismatch'
  | 'set-aside'

export interface Issue {
  kind: IssueKind
  /** How much it could mislead a reader. */
  severity: 'high' | 'medium' | 'low'
  /** How sure we are of our reading. */
  confidence: 'certain' | 'likely' | 'unsure'
  title: string
  /** What we did, short enough for one line on a phone. */
  summary: string
  /** What the filings say. */
  found: string
  /** What we did about it. */
  action: string
  filings: string[]
  financialYears: string[]
}

export interface YearRecord {
  financialYear: string
  status: 'filed' | 'corrected' | 'missing'
  /** Rupees, after any correction. Null when the accounts are missing. */
  revenue: number | null
  profit: number | null
  /** Rupees exactly as filed, before any correction. */
  asFiled: { revenue: number; profit: number; unit: Unit } | null
  source: string | null
  /** Earlier versions replaced by `source`. */
  replaces: string[]
  shareholders: number | null
  /** The annual return that gives the number of shareholders. */
  shareholdersSource: string | null
}

export interface Loan {
  lender: string
  amount: number
  registered: string | null
  repaid: string | null
  status: 'open' | 'repaid' | 'repaid-date-uncertain'
  filings: string[]
}

export interface CompanyRecord {
  company: string | null
  note: string | null
  incorporated: { filed: string | null; capital: number | null; directors: string[]; source: string } | null
  /** One entry per financial year, oldest first, with gaps included. */
  years: YearRecord[]
  currentDirectors: string[]
  loans: Loan[]
  /** Filings with repeated copies removed, in the order they were supplied. */
  filings: Filing[]
  duplicates: Filing[]
  setAside: SetAside[]
  /** Most serious first. */
  issues: Issue[]
}
