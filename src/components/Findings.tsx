import { useEffect, useRef } from 'react'
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import { Section } from '@/components/Section'
import { Sources } from '@/components/Sources'
import type { Issue } from '@/lib/filings'

const LEVELS = [
  { severity: 'high', title: 'Could mislead you', icon: TriangleAlert, tone: 'text-loss' },
  { severity: 'medium', title: 'Worth knowing', icon: CircleAlert, tone: 'text-chart' },
  { severity: 'low', title: 'Minor', icon: Info, tone: 'text-muted-foreground' },
] as const

const SURE: Record<Issue['confidence'], string> = {
  certain: 'We are certain of this.',
  likely: 'We think this is likely, but cannot be certain.',
  unsure: 'We are not sure about this one.',
}

export function Findings({ issues, onOpenFiling }: { issues: Issue[]; onOpenFiling: (label: string) => void }) {
  const list = useRef<HTMLDivElement>(null)

  // Closed items would print without their explanation.
  useEffect(() => {
    let opened: HTMLDetailsElement[] = []
    const open = () => {
      opened = [...(list.current?.querySelectorAll('details') ?? [])].filter((d) => !d.open)
      opened.forEach((d) => (d.open = true))
    }
    const restore = () => opened.forEach((d) => (d.open = false))
    window.addEventListener('beforeprint', open)
    window.addEventListener('afterprint', restore)
    return () => {
      window.removeEventListener('beforeprint', open)
      window.removeEventListener('afterprint', restore)
    }
  }, [])

  return (
    <Section id="problems" title="Problems in the data" intro="What looked wrong in the filings, and how we handled it. The original records are never changed.">
      {issues.length === 0 && (
        <p className="flex items-center gap-3 rounded-lg border bg-card p-5">
          <CircleCheck aria-hidden className="shrink-0 text-chart" /> We checked these filings and found no problems.
        </p>
      )}
      <div ref={list} className="space-y-10">
        {LEVELS.map(({ severity, title, icon: Icon, tone }) => {
          const group = issues.filter((issue) => issue.severity === severity)
          if (group.length === 0) return null
          return (
            <div key={severity}>
              <h3 className={`flex items-center gap-2 font-semibold ${tone}`}>
                <Icon aria-hidden className="size-5" /> {title} ({group.length})
              </h3>
              <ul className="mt-3 divide-y rounded-lg border bg-card">
                {group.map((issue, i) => (
                  <li key={i} className="break-inside-avoid">
                    <details className="group">
                      <summary className="block rounded-lg px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:px-5">
                        <span className="flex items-baseline gap-3">
                          <span className="min-w-0 flex-1 text-lg leading-snug font-semibold break-words">{issue.title}</span>
                          <Toggle />
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground group-open:hidden">{issue.summary}</span>
                      </summary>
                      <dl className="grid gap-x-6 gap-y-1 px-4 pb-4 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-y-3 sm:px-5">
                        <Row term="The filings say">{issue.found}</Row>
                        <Row term="What we did">{issue.action}</Row>
                        <Row term="How sure we are">
                          {SURE[issue.confidence]}
                          <Sources labels={issue.filings} onOpen={onOpenFiling} />
                        </Row>
                      </dl>
                    </details>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </Section>
  )
}

export const Toggle = () => (
  <span aria-hidden className="no-print shrink-0 text-sm font-medium text-chart">
    <span className="group-open:hidden">Show</span>
    <span className="hidden group-open:inline">Hide</span>
  </span>
)

const Row = ({ term, children }: { term: string; children: React.ReactNode }) => (
  <>
    <dt className="mt-2 text-sm text-muted-foreground sm:mt-0 sm:pt-0.5">{term}</dt>
    <dd className="max-w-prose min-w-0 break-words">{children}</dd>
  </>
)
