import type { ReactNode } from 'react'

type Props = { id: string; title: string; intro: ReactNode; children: ReactNode }

/** Heading beside the content on laptops, above it on phones. */
export function Section({ id, title, intro, children }: Props) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="grid gap-x-12 gap-y-6 border-t py-12 lg:grid-cols-[16rem_minmax(0,1fr)] lg:py-16">
      <div className="lg:sticky lg:top-8 lg:self-start">
        <h2 id={`${id}-title`} className="text-2xl leading-tight font-semibold">
          {title}
        </h2>
        <div className="mt-2 max-w-prose text-muted-foreground">{intro}</div>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}
