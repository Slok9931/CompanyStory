import { useEffect, useMemo, useRef, useState } from 'react'
import { Toggle } from '@/components/Findings'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import type { CompanyRecord } from '@/lib/filings'
import { cn } from '@/lib/utils'

/** Only a safeguard for enormous files. */
const LIMIT = 200

type Row = { index: number; label: string; form: string; filed: string; year: string; status: string | null; repeat: boolean; raw: unknown }

const text = (value: unknown) => (value === undefined || value === null || value === '' ? '' : String(value))

function toRows(record: CompanyRecord): Row[] {
  const replaced = new Set(record.years.flatMap((y) => y.replaces))
  const corrected = new Set(record.years.filter((y) => y.status === 'corrected').map((y) => y.source))
  const used = [...record.filings, ...record.duplicates].map((f) => ({
    index: f.index,
    label: f.label,
    form: f.formName,
    filed: text(f.filedRaw),
    year: f.financialYear ?? '',
    status: record.duplicates.includes(f)
      ? 'Repeat, not counted'
      : replaced.has(f.label)
        ? 'Replaced by a later version'
        : corrected.has(f.label)
          ? 'Unit corrected in the story'
          : null,
    repeat: record.duplicates.includes(f),
    raw: f.raw,
  }))
  const setAside = record.setAside.map((s) => {
    const raw = typeof s.raw === 'object' && s.raw !== null ? (s.raw as Record<string, unknown>) : {}
    return { index: s.index, label: s.label, form: text(raw.form) || 'Unknown form', filed: text(raw.filed), year: text(raw.financial_year), status: `Not used. ${s.reason}`, repeat: false, raw: s.raw }
  })
  return [...used, ...setAside].sort((a, b) => a.index - b.index)
}

/** `target` is the filing a source link asked for. A new object each time, so repeat clicks work. */
export function FilingsList({ record, target }: { record: CompanyRecord; target: { label: string } | null }) {
  const rows = useMemo(() => toRows(record), [record])
  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  // A source link opens the list before the effect below scrolls to the filing.
  const [lastTarget, setLastTarget] = useState(target)
  if (target !== lastTarget) {
    setLastTarget(target)
    if (target) setOpen(true)
  }
  const list = useRef<HTMLUListElement>(null)
  const wanted = target ? rows.findIndex((r) => r.label === target.label && !r.repeat) : -1
  const shown = showAll || wanted >= LIMIT ? rows : rows.slice(0, LIMIT)

  useEffect(() => {
    if (wanted < 0) return
    const details = list.current?.children[wanted]?.querySelector('details')
    if (!details) return
    details.open = true
    details.querySelector('summary')?.focus({ preventScroll: true })
    details.scrollIntoView({ block: 'center' })
  }, [target, wanted])

  return (
    <Section id="filings" title="Original filings" intro={`${rows.length === 1 ? 'The only filing' : `All ${rows.length} filings`}, exactly as supplied and in the same order.`}>
      <Button variant="outline" className="no-print h-11" aria-expanded={open} aria-controls="filings-list" onClick={() => setOpen(!open)}>
        {open ? 'Hide' : 'Show'} {rows.length === 1 ? 'the filing' : `all ${rows.length} filings`}
      </Button>
      {/* Always present, so that printing includes the filings. */}
      <ul ref={list} id="filings-list" className={cn('mt-6 divide-y rounded-lg border bg-card print:block', !open && 'hidden')}>
        {shown.map((row) => (
          <li key={row.index} className="break-inside-avoid">
            <details className="group">
              <summary className="flex items-start gap-3 rounded-lg px-4 py-3 focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:px-5">
                <span className="grid min-w-0 flex-1 gap-x-4 sm:grid-cols-[minmax(0,1fr)_7rem_6rem]">
                  <span className="min-w-0">
                    <span className="font-semibold break-words">{row.form}</span>{' '}
                    <span className="text-sm break-all text-muted-foreground">{row.label}</span>
                    {row.status && <span className="block text-sm break-words text-loss">{row.status}</span>}
                  </span>
                  <span className="text-sm break-all text-muted-foreground tabular-nums sm:pt-0.5">{row.filed ? row.filed : 'No date'}</span>
                  <span className="text-sm break-all text-muted-foreground tabular-nums sm:pt-0.5">{row.year && `FY ${row.year}`}</span>
                </span>
                <Toggle />
              </summary>
              <pre className="mx-4 mb-4 overflow-x-auto rounded bg-muted p-3 text-sm whitespace-pre-wrap break-words sm:mx-5">
                {JSON.stringify(row.raw, null, 2)}
              </pre>
            </details>
          </li>
        ))}
      </ul>
      {open && rows.length > shown.length && (
        <Button variant="outline" className="mt-6 h-11" onClick={() => setShowAll(true)}>
          Show the other {rows.length - shown.length}
        </Button>
      )}
    </Section>
  )
}
