import { useEffect, useRef } from 'react'
import { BarChart } from 'echarts/charts'
import { GridComponent, TitleComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import type { EChartsCoreOption } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'

// Register only what we use, to keep the bundle small.
echarts.use([BarChart, GridComponent, TitleComponent, TooltipComponent, SVGRenderer])

type Props = {
  option: EChartsCoreOption
  label: string
  className?: string
  /** Called with the category under the pointer, anywhere in the column. */
  onSelect?: (index: number) => void
}

export function EChart({ option, label, className, onSelect }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const select = useRef(onSelect)

  useEffect(() => {
    select.current = onSelect
  }, [onSelect])

  useEffect(() => {
    const chart = echarts.init(ref.current!, null, { renderer: 'svg' })
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(ref.current!)
    chart.getZr().on('click', (event) => {
      const point = chart.convertFromPixel({ gridIndex: 0 }, [event.offsetX, 0])
      if (point) select.current?.(point[0])
    })
    return () => {
      observer.disconnect()
      chart.dispose()
    }
  }, [])

  useEffect(() => {
    echarts.getInstanceByDom(ref.current!)?.setOption(option, true)
  }, [option])

  return <div ref={ref} role="img" aria-label={label} className={className} />
}
