import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, FileUp, FileWarning } from 'lucide-react'
import { FilePicker } from '@/components/FilePicker'
import { FilingsList } from '@/components/FilingsList'
import { Findings } from '@/components/Findings'
import { Performance } from '@/components/Performance'
import { Timeline } from '@/components/Timeline'
import { Button } from '@/components/ui/button'
import { analyse, keyFacts, parseFilings, summarise, tellStory, type CompanyRecord, type FileError } from '@/lib/filings'
import { cn } from '@/lib/utils'
import sample from '../filings.json?raw'

type Loaded = { key: number; name: string | null } & ({ record: CompanyRecord } | { error: FileError })

function load(text: string, name: string | null, key: number): Loaded {
  const result = parseFilings(text)
  return result.ok ? { key, name, record: analyse(result.file) } : { key, name, error: result.error }
}

export default function App() {
  const [loaded, setLoaded] = useState(() => load(sample, null, 0))
  const [picking, setPicking] = useState(false)

  const open = (text: string, name: string | null) => {
    setLoaded((current) => load(text, name, current.key + 1))
    setPicking(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const reset = () => open(sample, null)
  const company = 'record' in loaded ? (loaded.record.company ?? 'Unnamed company') : 'File not read'

  useEffect(() => {
    document.title = `${company} | Company Story`
  }, [company])

  return (
    <>
      <div className="print-dark-text bg-hero text-white [--ring:white]">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <p className="text-lg font-semibold">Company Story</p>
          <Button
            variant="ghost"
            className="no-print h-11 border border-white/30 text-white hover:bg-white/10 hover:text-white"
            onClick={() => setPicking(true)}
          >
            <FileUp aria-hidden /> Try another file
          </Button>
        </header>
        {'record' in loaded ? <Hero record={loaded.record} name={loaded.name} onReset={reset} /> : null}
      </div>
      {'record' in loaded ? (
        <Story key={loaded.key} record={loaded.record} />
      ) : (
        <Unreadable error={loaded.error} name={loaded.name} onPick={() => setPicking(true)} onReset={reset} />
      )}
      <FilePicker open={picking} onClose={() => setPicking(false)} onLoad={open} />
    </>
  )
}

function Hero({ record, name, onReset }: { record: CompanyRecord; name: string | null; onReset: () => void }) {
  const [opening, ...rest] = useMemo(() => summarise(record), [record])
  const facts = keyFacts(record)
  const serious = record.issues.filter((i) => i.severity === 'high').length
  const total = record.issues.length

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-10 sm:px-6 lg:pt-12 lg:pb-14">
      {name && (
        <p className="mb-6 flex flex-wrap items-center gap-x-3 text-white/80">
          <span className="min-w-0 break-all">You are viewing: {name}</span>
          <button type="button" onClick={onReset} className="min-h-11 rounded font-semibold text-white underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none">
            Back to the original company
          </button>
        </p>
      )}
      <h1 className="line-clamp-4 text-lg font-medium break-words text-white/80" title={record.company ?? undefined}>
        {record.company ?? 'Unnamed company'}
      </h1>
      <p className="mt-2 line-clamp-6 max-w-4xl text-3xl leading-[1.15] font-semibold text-balance break-words sm:text-4xl lg:text-5xl">{opening}</p>
      {rest.length > 0 && <p className="mt-4 max-w-2xl text-lg text-white/85 lg:text-xl">{rest.join(' ')}</p>}

      {facts.length > 0 && (
        <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-white/20 pt-6 lg:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label} className="min-w-0">
              <dt className="text-white/75">{fact.label}</dt>
              <dd>
                <span className="block text-2xl leading-tight font-semibold break-words">{fact.value}</span>
                <span className="line-clamp-3 text-sm break-words text-white/75">{fact.detail}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}

      {total > 0 && (
        <a
          href="#problems"
          className={cn(
            'mt-8 inline-flex min-h-11 items-center gap-2 rounded-md bg-white/10 px-4 py-2 leading-snug hover:bg-white/20',
            'focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none',
          )}
        >
          <span>
            We found {total} {total === 1 ? 'problem' : 'problems'} in this data
            {serious > 0 && `, and ${serious} could mislead you`}.
          </span>
          <ArrowDown aria-hidden className="size-4 shrink-0" />
        </a>
      )}
    </div>
  )
}

function Story({ record }: { record: CompanyRecord }) {
  const chapters = useMemo(() => tellStory(record), [record])
  const [target, setTarget] = useState<{ label: string } | null>(null)
  const openFiling = (label: string) => setTarget({ label })

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <main className="[&>section:first-child]:border-t-0">
        <Performance record={record} onOpenFiling={openFiling} />
        <Timeline chapters={chapters} onOpenFiling={openFiling} />
        <Findings issues={record.issues} onOpenFiling={openFiling} />
        <FilingsList record={record} target={target} />
      </main>
      <footer className="border-t py-8 text-sm break-words text-muted-foreground">
        {record.note && <p>{record.note}</p>}
        <p>1 lakh is 1,00,000 and 1 crore is 1,00,00,000. Written from the filings by fixed rules, so check the originals before you rely on it.</p>
      </footer>
    </div>
  )
}

function Unreadable({ error, name, onPick, onReset }: { error: FileError; name: string | null; onPick: () => void; onReset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-16 sm:px-6 lg:py-24" role="alert">
      <FileWarning aria-hidden className="size-10 text-loss" />
      <h1 className="mt-4 text-3xl leading-tight font-semibold">{error.title}</h1>
      <p className="mt-2 text-lg break-words">{error.message}</p>
      {name && <p className="mt-2 break-all text-muted-foreground">You opened: {name}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button className="h-11" onClick={onPick}>Choose another file</Button>
        <Button variant="outline" className="h-11" onClick={onReset}>Back to the original company</Button>
      </div>
    </main>
  )
}
