import { useMemo } from 'react'
import { EChart } from '@/components/EChart'
import { formatMoney, type YearRecord } from '@/lib/filings'

const BLUE = '#2b62ab'
const RED = '#c2482d'
const INK = '#51607a'
const FONT = '"Anek Latin Variable", system-ui, sans-serif'

type Props = { years: YearRecord[]; selected: number; onSelect: (index: number) => void }

const stripes = { symbol: 'rect', color: 'rgba(255,255,255,0.6)', dashArrayX: [1, 0], dashArrayY: [2, 4], rotation: -Math.PI / 4 }

/** Revenue and profit differ too much in size to share an axis, so each gets its own panel. */
export default function PerformanceChart({ years, selected, onSelect }: Props) {
  const option = useMemo(() => {
    const largest = Math.max(...years.flatMap((y) => [y.revenue ?? 0, Math.abs(y.profit ?? 0)]))
    const [unit, size] = largest >= 1e7 ? ['crore', 1e7] : largest >= 1e5 ? ['lakh', 1e5] : ['', 1]
    const canHover = window.matchMedia('(hover: hover)').matches
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const bands = years.map((y, i) => (i === selected ? '#e3ecf8' : y.status === 'missing' ? '#eef0f4' : 'transparent'))
    const names = years.map((y) => y.financialYear)
    const axis = {
      type: 'category',
      data: names,
      axisTick: { show: false },
      splitArea: { show: true, interval: 0, areaStyle: { color: bands } },
    }
    const values = {
      type: 'value',
      splitNumber: 3,
      axisLabel: { color: INK, fontSize: 12, formatter: (v: number) => (v / size).toLocaleString('en-IN').replace('-', '−') },
      splitLine: { lineStyle: { color: '#dfe4ec' } },
    }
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
        if (value === null) return null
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
            position: below ? 'bottom' : 'top',
            align: years.length > 4 && i === 0 ? 'left' : years.length > 4 && i === years.length - 1 ? 'right' : 'center',
            offset: years.length > 4 && i === 0 ? [-12, 0] : years.length > 4 && i === years.length - 1 ? [12, 0] : [0, 0],
            formatter: formatMoney(value),
            color: '#14263f',
            fontWeight: 600,
            fontSize: 13,
            backgroundColor: '#e3ecf8',
            borderRadius: 3,
            padding: [3, 5],
          },
        }
      }),
    })
    const title = (text: string, top: number) => ({
      text: unit ? `${text}, ₹ ${unit}` : `${text}, ₹`,
      left: 0,
      top,
      textStyle: { fontSize: 14, fontWeight: 600, color: '#14263f', fontFamily: FONT },
    })

    return {
      animationDuration: still ? 0 : 500,
      animationDurationUpdate: 0,
      textStyle: { fontFamily: FONT },
      title: [title('Revenue', 0), title('Profit or loss', 262)],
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
        { ...values, gridIndex: 0 },
        { ...values, gridIndex: 1, splitNumber: 2 },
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

  const first = years[0].financialYear
  const last = years.at(-1)!.financialYear
  return (
    <EChart
      option={option}
      onSelect={onSelect}
      label={`Bar charts of revenue and profit from ${first} to ${last}. The same figures are in the table view.`}
      className="h-[470px] w-full cursor-pointer"
    />
  )
}
