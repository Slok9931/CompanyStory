import { useState } from 'react'
import { Section } from '@/components/Section'
import { Sources } from '@/components/Sources'
import { Button } from '@/components/ui/button'
import type { Chapter } from '@/lib/filings'
import { cn } from '@/lib/utils'

const LIMIT = 12

const DOT: Record<Chapter['tone'], string> = {
  good: 'bg-chart border-chart',
  bad: 'bg-loss border-loss',
  gap: 'bg-background border-dashed border-muted-foreground',
  plain: 'bg-background border-chart',
}

export function Timeline({ chapters, onOpenFiling }: { chapters: Chapter[]; onOpenFiling: (label: string) => void }) {
  const [all, setAll] = useState(false)
  if (chapters.length === 0) return null
  const shown = all ? chapters : chapters.slice(0, LIMIT)
  return (
    <Section id="timeline" title="Year by year" intro="What happened in each financial year, April to March.">
      <ol>
        {shown.map((chapter, i) => (
          <li key={chapter.financialYear} className="relative break-inside-avoid pb-8 pl-8 last:pb-0">
            {i < shown.length - 1 && <span aria-hidden className="absolute top-3 bottom-[-0.75rem] left-[6px] w-0.5 bg-border" />}
            <span aria-hidden className={cn('print-color absolute top-[7px] left-0 size-3.5 rounded-full border-2', DOT[chapter.tone])} />
            <div className="sm:grid sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-4">
              <p className="font-semibold text-muted-foreground tabular-nums">{chapter.financialYear}</p>
              <div>
                <h3 className="text-lg leading-snug font-semibold break-words">{chapter.title}</h3>
                <p className="mt-1 max-w-prose break-words">{chapter.sentences.join(' ')}</p>
                <Sources labels={chapter.sources} onOpen={onOpenFiling} />
              </div>
            </div>
          </li>
        ))}
      </ol>
      {chapters.length > shown.length && (
        <Button variant="outline" className="mt-8 h-11" onClick={() => setAll(true)}>
          Show all {chapters.length} years
        </Button>
      )}
    </Section>
  )
}
