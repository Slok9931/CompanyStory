type Props = { labels: string[]; onOpen: (label: string) => void }

const LIMIT = 6

/** Links from a statement to the filings behind it. */
export function Sources({ labels, onOpen }: Props) {
  if (labels.length === 0) return null
  return (
    <p className="no-print flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
      <span className="mr-1">{labels.length === 1 ? 'Filing' : 'Filings'}</span>
      {labels.slice(0, LIMIT).map((label) => (
        <button
          key={label}
          type="button"
          onClick={() => onOpen(label)}
          className="min-h-9 max-w-full rounded px-1.5 font-medium break-all text-chart underline decoration-chart/30 underline-offset-4 hover:decoration-chart focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {label}
        </button>
      ))}
      {labels.length > LIMIT && <span>and {labels.length - LIMIT} more</span>}
    </p>
  )
}
