import { useMemo } from 'react'
import { EChart } from '@/components/EChart'
import { chartDescription, chartScale, yearSummary, type Scale } from '@/lib/chart'
import { formatMoney, isImplausible, type YearRecord } from '@/lib/filings'

const BLUE = '#2b62ab'
const RED = '#c2482d'
const INK = '#51607a'
const FONT = '"Anek Latin Variable", system-ui, sans-serif'

type Props = { years: YearRecord[]; selected: number; onSelect: (index: number) => void }

const stripes = { symbol: 'rect', color: 'rgba(255,255,255,0.6)', dashArrayX: [1, 0], dashArrayY: [2, 4], rotation: -Math.PI / 4 }

/** Revenue and profit differ too much in size to share an axis, so each gets its own panel. */
export default function PerformanceChart({ years, selected, onSelect }: Props) {
  const option = useMemo(() => {
    const revenueScale = chartScale(years.map((y) => y.revenue))
    const profitScale = chartScale(years.map((y) => y.profit))
    const canHover = window.matchMedia('(hover: hover)').matches
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const bands = years.map((y, i) => (i === selected && years.length > 1 ? '#e3ecf8' : y.status === 'missing' ? '#eef0f4' : 'transparent'))
    const names = years.map((y) => y.financialYear)
    const axis = {
      type: 'category',
      data: names,
      axisTick: { show: false },
      splitArea: { show: true, interval: 0, areaStyle: { color: bands } },
    }
    const values = (panel: number, { size, flat }: Scale, splitNumber: number) => ({
      type: 'value',
      gridIndex: panel,
      splitNumber,
      // With only zeros to plot, show a single zero line. Otherwise never split a rupee.
      ...(flat ? { min: 0, max: 1, interval: 1 } : size === 1 ? { minInterval: 1 } : {}),
      axisLabel: { color: INK, fontSize: 12, formatter: (v: number) => (flat && v !== 0 ? '' : (v / size).toLocaleString('en-IN').replace('-', '−')) },
      splitLine: { show: !flat, lineStyle: { color: '#dfe4ec' } },
    })
    const bars = (key: 'revenue' | 'profit', panel: number) => ({
      name: key,
      type: 'bar',
      stack: `panel${panel}`,
      xAxisIndex: panel,
      yAxisIndex: panel,
      barMaxWidth: 24,
      barCategoryGap: '30%',
      data: years.map((y, i) => {
        const value = y[key]
        // A figure too large to be real would flatten every real year, so it is not drawn.
        if (value === null || isImplausible(value)) return null
        const below = value < 0
        return {
          value,
          itemStyle: {
            color: below ? RED : BLUE,
            borderRadius: below ? [0, 0, 4, 4] : [4, 4, 0, 0],
            ...(y.status === 'corrected' ? { decal: stripes } : {}),
          },
          label: {
            show: i === selected,
            // Above the zero line for losses too, or it can cover the year underneath.
            position: 'top',
            align: years.length > 4 && i === 0 ? 'left' : years.length > 4 && i === years.length - 1 ? 'right' : 'center',
            offset: years.length > 4 && i === 0 ? [-12, 0] : years.length > 4 && i === years.length - 1 ? [12, 0] : [0, 0],
            formatter: formatMoney(value),
            color: '#14263f',
            fontWeight: 600,
            fontSize: 13,
            backgroundColor: years.length > 1 ? '#e3ecf8' : 'transparent',
            borderRadius: 3,
            padding: [3, 5],
          },
        }
      }),
    })
    const title = (text: string, { unit }: Scale, top: number) => ({
      text: unit ? `${text}, ₹ ${unit}` : `${text}, ₹`,
      left: 0,
      top,
      textStyle: { fontSize: 14, fontWeight: 600, color: '#14263f', fontFamily: FONT },
    })

    return {
      animationDuration: still ? 0 : 500,
      animationDurationUpdate: 0,
      textStyle: { fontFamily: FONT },
      title: [title('Revenue', revenueScale, 0), title('Profit or loss', profitScale, 262)],
      grid: [
        { left: 36, right: 8, top: 48, height: 190 },
        { left: 36, right: 8, top: 310, height: 110 },
      ],
      xAxis: [
        { ...axis, gridIndex: 0, axisLabel: { show: false }, axisLine: { lineStyle: { color: '#9aa6b8' } } },
        {
          ...axis,
          gridIndex: 1,
          axisLine: { onZero: true, lineStyle: { color: '#9aa6b8' } },
          // Two short lines fit under narrow phone columns.
          axisLabel: { color: INK, fontSize: 12, lineHeight: 14, margin: 10, formatter: (v: string) => v.replace('-', '\n–'), hideOverlap: true },
        },
      ],
      yAxis: [
        values(0, revenueScale, 3),
        values(1, profitScale, 2),
      ],
      tooltip: {
        show: canHover,
        trigger: 'axis',
        axisPointer: { type: 'none' },
        backgroundColor: '#ffffff',
        borderColor: '#d5dbe5',
        padding: [8, 12],
        textStyle: { color: '#14263f', fontFamily: FONT, fontSize: 14 },
        formatter: (items: { dataIndex: number }[]) => {
          const year = years[items[0]?.dataIndex]
          if (!year) return ''
          if (year.revenue === null || year.profit === null) return `<b>${year.financialYear}</b><br>No usable accounts`
          return `<b>${year.financialYear}</b><br>Revenue ${formatMoney(year.revenue)}<br>${year.profit < 0 ? 'Loss' : 'Profit'} ${formatMoney(Math.abs(year.profit))}`
        },
      },
      series: [bars('revenue', 0), bars('profit', 1)],
    }
  }, [years, selected])

  return (
    <div className="relative">
      <EChart
        option={option}
        onSelect={onSelect}
        label={chartDescription(years)}
        className="h-[470px] w-full"
      />
      {/* The bars are drawn as one picture, so each year gets its own control over its column. */}
      <div
        role="group"
        aria-label="Years on the chart"
        className="pointer-events-none absolute top-[48px] right-2 bottom-[50px] left-9 flex"
      >
        {years.map((year, i) => (
          <button
            key={year.financialYear}
            type="button"
            aria-label={yearSummary(year)}
            aria-pressed={i === selected}
            onFocus={() => onSelect(i)}
            onClick={() => onSelect(i)}
            className="h-full flex-1 rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          />
        ))}
      </div>
    </div>
  )
}
