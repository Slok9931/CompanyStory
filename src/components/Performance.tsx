import { lazy, Suspense, useState } from 'react'
import { ChartColumn, ChevronLeft, ChevronRight, Table2 } from 'lucide-react'
import { Section } from '@/components/Section'
import { Sources } from '@/components/Sources'
import { Button } from '@/components/ui/button'
import { formatMoney, hasAccounts, isImplausible, type CompanyRecord, type YearRecord } from '@/lib/filings'
import { cn } from '@/lib/utils'

// The chart library is large, so the words load first.
const PerformanceChart = lazy(() => import('@/components/PerformanceChart'))

type Props = { record: CompanyRecord; onOpenFiling: (label: string) => void }

export function Performance({ record, onOpenFiling }: Props) {
  const { years } = record
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const [selected, setSelected] = useState(() => Math.max(0, years.findLastIndex(hasAccounts)))

  if (!years.some(hasAccounts)) {
    return (
      <Section id="performance" title="Revenue and profit" intro="How the company performed each year.">
        <p className="rounded-lg border border-dashed bg-card p-6 text-muted-foreground">
          There are no usable accounts in this file, so there is nothing to chart.
        </p>
      </Section>
    )
  }

  const year = years[selected]
  return (
    <Section
      id="performance"
      title="Revenue and profit"
      intro={
        years.length === 1
          ? 'This file covers one year.'
          : view === 'chart'
            ? 'Select a year on the chart to see its figures.'
            : 'Every year in one table.'
      }
    >
      <div className="no-print mb-6 flex gap-2" role="group" aria-label="Choose a view">
        {(['chart', 'table'] as const).map((option) => (
          <Button
            key={option}
            variant={view === option ? 'default' : 'outline'}
            className="h-11 sm:h-9"
            aria-pressed={view === option}
            onClick={() => setView(option)}
          >
            {option === 'chart' ? <ChartColumn aria-hidden /> : <Table2 aria-hidden />}
            {option === 'chart' ? 'Chart' : 'Table'}
          </Button>
        ))}
      </div>

      {view === 'chart' ? (
        <>
          <Suspense fallback={<div className="grid h-[470px] place-items-center text-muted-foreground">Loading chart…</div>}>
            <PerformanceChart years={years} selected={selected} onSelect={setSelected} />
          </Suspense>
          <Key years={years} />
          <div className="no-print mt-6 flex items-stretch gap-2 rounded-lg border bg-card sm:gap-4">
            {years.length > 1 && (
              <Step label="Previous year" disabled={selected === 0} onClick={() => setSelected(selected - 1)} icon={<ChevronLeft aria-hidden />} />
            )}
            <div className={cn('min-w-0 flex-1 py-4', years.length === 1 && 'px-4')} aria-live="polite">
              <YearDetail year={year} />
              {year.source && <Sources labels={[...year.replaces, year.source]} onOpen={onOpenFiling} />}
            </div>
            {years.length > 1 && (
              <Step label="Next year" disabled={selected === years.length - 1} onClick={() => setSelected(selected + 1)} icon={<ChevronRight aria-hidden />} />
            )}
          </div>
          {/* Paper cannot be clicked, so print every year. */}
          <div className="mt-6 hidden print:block">
            <YearTable years={years} />
          </div>
        </>
      ) : (
        <YearTable years={years} />
      )}
    </Section>
  )
}

type StepProps = { label: string; icon: React.ReactNode; disabled: boolean; onClick: () => void }

/** Uses aria-disabled, because a disabled button drops keyboard focus when the last year is reached. */
function Step({ label, icon, disabled, onClick }: StepProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className="no-print grid w-11 shrink-0 place-items-center rounded-lg text-chart hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-disabled:cursor-default aria-disabled:text-border aria-disabled:hover:bg-transparent"
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
    >
      {icon}
    </button>
  )
}

function Key({ years }: { years: YearRecord[] }) {
  const corrected = years.some((y) => y.status === 'corrected')
  const missing = years.some((y) => y.status === 'missing')
  const loss = years.some((y) => (y.profit ?? 0) < 0)
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
      {loss && <KeyItem swatch="bg-[#c2482d]">Loss</KeyItem>}
      {corrected && (
        <KeyItem swatch="bg-[repeating-linear-gradient(-45deg,#2b62ab_0_3px,#aac1de_3px_5px)]">Unit corrected by us</KeyItem>
      )}
      {missing && <KeyItem swatch="border border-[#9aa6b8] bg-[#eef0f4]">No usable accounts</KeyItem>}
    </ul>
  )
}

const KeyItem = ({ swatch, children }: { swatch: string; children: React.ReactNode }) => (
  <li className="flex items-center gap-2">
    <span aria-hidden className={cn('print-color size-3.5 rounded-sm', swatch)} />
    {children}
  </li>
)

function YearDetail({ year }: { year: YearRecord }) {
  if (!hasAccounts(year)) {
    return (
      <>
        <h3 className="font-semibold">{year.financialYear}</h3>
        <p className="text-muted-foreground">There are no usable accounts for this year in the file. We have not estimated any figures.</p>
      </>
    )
  }
  // A percentage worked out from a figure we would not print is not worth showing.
  const margin =
    year.revenue > 0 && !isImplausible(year.revenue) && !isImplausible(year.profit)
      ? (year.profit / year.revenue) * 100
      : null
  return (
    <>
      <h3 className="font-semibold">{year.financialYear}</h3>
      <dl className="mt-1 flex flex-wrap gap-x-8 gap-y-2">
        <Figure label="Revenue" value={formatMoney(year.revenue)} />
        <Figure label={year.profit < 0 ? 'Loss' : 'Profit'} value={formatMoney(Math.abs(year.profit))} loss={year.profit < 0} />
        {margin !== null && (
          <Figure label={`${margin < 0 ? 'Lost' : 'Kept'} from every ₹100 earned`} value={`₹${Math.abs(margin).toLocaleString('en-IN', { maximumFractionDigits: 1 })}`} />
        )}
      </dl>
      {year.status === 'corrected' && (
        <p className="mt-2 text-sm text-muted-foreground">
          Filed as {formatMoney(year.asFiled!.revenue)} revenue and {formatMoney(year.asFiled!.profit)} profit. We corrected the unit.
        </p>
      )}
    </>
  )
}

const Figure = ({ label, value, loss }: { label: string; value: string; loss?: boolean }) => (
  <div>
    <dt className="text-sm text-muted-foreground">{label}</dt>
    <dd className={cn('text-lg leading-snug font-semibold', loss && 'text-loss')}>{value}</dd>
  </div>
)

function YearTable({ years }: { years: YearRecord[] }) {
  return (
    <table className="w-full tabular-nums">
      <caption className="sr-only">Revenue and profit by financial year</caption>
      <thead>
        <tr className="border-b text-left text-sm text-muted-foreground">
          <th scope="col" className="py-2 pr-2 font-medium">Year</th>
          <th scope="col" className="px-2 py-2 text-right font-medium">Revenue</th>
          <th scope="col" className="py-2 pl-2 text-right font-medium">Profit</th>
        </tr>
      </thead>
      <tbody>
        {years.map((year) => (
          <tr key={year.financialYear} className="border-b align-top">
            <th scope="row" className="py-3 pr-2 text-left font-medium">
              {year.financialYear}
              {year.status === 'corrected' && <span className="block text-sm font-normal text-muted-foreground">Unit corrected</span>}
            </th>
            {hasAccounts(year) ? (
              <>
                <td className="px-2 py-3 text-right">{formatMoney(year.revenue)}</td>
                <td className={cn('py-3 pl-2 text-right', year.profit < 0 && 'text-loss')}>{formatMoney(year.profit)}</td>
              </>
            ) : (
              <td colSpan={2} className="py-3 pl-2 text-right text-muted-foreground">No usable accounts</td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
